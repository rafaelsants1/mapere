// Tela 22 · Privacidade: localização (só neste aparelho), nome nos check-ins (usuario.mostrar_nome_checkin),
// o que os outros veem, baixar os dados e excluir a conta. A confirmação de exclusão (sem tela no Figma)
// oferece também desativar, que guarda tudo até a pessoa entrar de novo.
import { useState } from 'react';
import { useLocation } from 'wouter';
import { Camera, Check, ChevronRight, Download, Shield, Trash2, X } from 'lucide-react';
import { Botao, Interruptor } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { useLocalizacao, useLocalizacaoDesligada } from '../../dados/ambiente';
import { baixarMeusDados, desativarConta, excluirConta, useMostrarNome, usePerfil } from '../../dados/perfil';
import { usarLocalizacao } from '../../lib/geo';
import { mensagemDeErro } from '../../lib/erros';
import { LinhaMenu } from './Perfil';
import './perfil.css';

export function Privacidade({ usuarioId }: { usuarioId: string }) {
  const toast = useToast();
  const perfil = usePerfil(usuarioId);
  const mostrarNome = useMostrarNome(usuarioId);
  const local = useLocalizacao();
  const desligada = useLocalizacaoDesligada();
  const [baixando, setBaixando] = useState(false);

  const bloqueada = !desligada && local.estado === 'negada';
  const usando = !desligada && !bloqueada;
  const mostrando = perfil.data?.mostrarNome ?? false;

  async function baixar() {
    setBaixando(true);
    try {
      await baixarMeusDados(usuarioId);
      toast({ titulo: 'Seus dados foram baixados', texto: 'O arquivo JSON está nos downloads do aparelho.' });
    } catch (e) {
      console.error('[Mapere] baixar dados', e);
      toast({ tipo: 'erro', titulo: 'Não deu para baixar', texto: mensagemDeErro(e, 'leitura') });
    } finally {
      setBaixando(false);
    }
  }

  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo titulo="Privacidade" />
        <p className="t-corpo c-secundario">
          O Mapere precisa saber do posto, não de você. Veja o que aparece para as outras pessoas.
        </p>

        <ul className="cartao lista-ajustes">
          <li className="ajuste-linha">
            <span className="ajuste-texto">
              <span className="t-corpo-forte">Usar minha localização</span>
              <span className="t-apoio c-secundario">
                {bloqueada
                  ? 'Bloqueada neste navegador. Libere nos ajustes do site.'
                  : 'Só com o app aberto, para a distância até os postos'}
              </span>
            </span>
            <Interruptor
              ligado={usando}
              rotulo="Usar minha localização"
              aoMudar={(ligar) => {
                if (ligar) local.pedir();
                else usarLocalizacao(false);
              }}
            />
          </li>
          <li className="ajuste-linha">
            <span className="ajuste-texto">
              <span className="t-corpo-forte">Mostrar meu nome nos check-ins</span>
              <span className="t-apoio c-secundario">
                {mostrando
                  ? `Ligado, aparece “confirmado por ${perfil.data?.nome ?? 'você'}”`
                  : 'Desligado, aparece só “confirmado por 1 pessoa”'}
              </span>
            </span>
            <Interruptor
              ligado={mostrando}
              rotulo="Mostrar meu nome nos check-ins"
              disabled={!perfil.data}
              aoMudar={(mostrar) =>
                mostrarNome.mutate(mostrar, {
                  onError: (e) => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: mensagemDeErro(e, 'gravar') }),
                })
              }
            />
          </li>
        </ul>

        <section className="notificacoes-bloco" aria-labelledby="titulo-veem">
          <h2 id="titulo-veem" className="t-rotulo c-secundario">
            O que os outros veem
          </h2>
          <ul className="cartao lista-veem">
            <li className="t-corpo">
              <Check size={20} strokeWidth={2} aria-hidden="true" />O status que você confirmou e quando
            </li>
            <li className="t-corpo">
              <Camera size={20} strokeWidth={2} aria-hidden="true" />
              As fotos que você enviar do carregador
            </li>
            <li className="t-corpo c-secundario">
              <Shield size={20} strokeWidth={2} aria-hidden="true" />
              Nunca sua localização, seu carro ou seu e-mail
            </li>
          </ul>
        </section>

        <nav className="cartao menu" aria-label="Seus dados">
          <button type="button" className="menu-linha" onClick={baixar} disabled={baixando} aria-busy={baixando || undefined}>
            <Download size={22} strokeWidth={2} aria-hidden="true" />
            <span className="menu-texto t-corpo-forte">{baixando ? 'Preparando o arquivo…' : 'Baixar meus dados'}</span>
            <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <LinhaMenu href="/perfil/sobre/privacidade" icone={Shield} nome="Política de privacidade" />
          <LinhaMenu href="/perfil/excluir" icone={X} nome="Excluir minha conta" perigo />
        </nav>

        <p className="t-apoio c-secundario">
          Ao excluir a conta, seus check-ins continuam no histórico do posto, sem o seu nome.
        </p>
      </main>
    </div>
  );
}

// ---------- Confirmação de exclusão ----------
export function ExcluirConta({ usuarioId }: { usuarioId: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const [fazendo, setFazendo] = useState<'excluir' | 'desativar' | null>(null);

  async function executar(acao: 'excluir' | 'desativar') {
    setFazendo(acao);
    try {
      if (acao === 'excluir') await excluirConta(usuarioId);
      else await desativarConta(usuarioId);
      navegar('/boas-vindas', { replace: true });
      toast(
        acao === 'excluir'
          ? { titulo: 'Conta excluída', texto: 'Obrigado por ter ajudado o mapa.' }
          : { titulo: 'Conta desativada', texto: 'Para voltar, é só entrar de novo.' },
      );
    } catch (e) {
      console.error(`[Mapere] ${acao} conta`, e);
      toast({ tipo: 'erro', titulo: 'Não deu para concluir', texto: mensagemDeErro(e, 'conta') });
      setFazendo(null);
    }
  }

  return (
    <div className="tela">
      <main className="tela-corpo perfil-sub">
        <Topo fechar voltarPara="/perfil/privacidade" />
        <span className="perfil-selo" aria-hidden="true">
          <Trash2 size={30} strokeWidth={2} />
        </span>
        <header className="bloco-titulo">
          <h1 className="t-titulo-medio">Excluir sua conta?</h1>
          <p className="t-corpo c-secundario">
            Some o seu perfil, o carro, os favoritos, os alertas e as fotos que você enviou. Os check-ins e relatos continuam no
            histórico dos postos, sem o seu nome. Não dá para desfazer.
          </p>
        </header>
        <div className="cartao perfil-desativar">
          <p className="t-corpo-forte">Prefere só dar um tempo?</p>
          <p className="t-apoio c-secundario">
            Desativada, a conta some do app e tudo fica guardado. Ela volta quando você entrar de novo.
          </p>
        </div>
      </main>
      <footer className="rodape-fixo">
        <Botao icone={Trash2} carregando={fazendo === 'excluir'} disabled={fazendo !== null} onClick={() => executar('excluir')}>
          Excluir minha conta
        </Botao>
        <Botao
          tipo="secundario"
          className="botao--contorno-forte"
          carregando={fazendo === 'desativar'}
          disabled={fazendo !== null}
          onClick={() => executar('desativar')}
        >
          Só desativar por enquanto
        </Botao>
      </footer>
    </div>
  );
}
