// Tela 07 · Favoritos: os postos guardados, com status, distância e o sino do alerta.
import { useMemo } from 'react';
import { Link, useLocation } from 'wouter';
import { Bell, Heart, LogIn, Map as IconeMapa } from 'lucide-react';
import { Botao, ChipStatus } from '../../ui/controles';
import { NavegacaoInferior, type Aba } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { useSessao } from '../../dados/contextoSessao';
import { useLocalizacao } from '../../dados/ambiente';
import { linhaLocal, ordenarFavoritos, useFavoritos, useSino, type Favorito } from '../../dados/posto';
import { linhaConfirmacao } from '../../lib/status';
import { estadoPush } from '../../lib/push';
import './conta.css';

/** Aba que precisa de conta: convite para entrar, sem tirar a pessoa da aba. */
export function SemConta({ aba, texto }: { aba: Aba; texto: string }) {
  const [, navegar] = useLocation();
  return (
    <div className="conta-vazio">
      <p className="t-corpo">{texto}</p>
      <Botao icone={LogIn} onClick={() => navegar(`/entrar?depois=/${aba}`)}>
        Entrar
      </Botao>
      <Botao tipo="secundario" className="botao--contorno-forte" onClick={() => navegar('/criar-conta')}>
        Criar conta
      </Botao>
    </div>
  );
}

export function Favoritos() {
  const [, navegar] = useLocation();
  const toast = useToast();
  const { usuarioId } = useSessao();
  const { pos } = useLocalizacao();
  const favoritos = useFavoritos(usuarioId);
  const sino = useSino(usuarioId);

  const lista = useMemo(() => ordenarFavoritos(favoritos.data, pos), [favoritos.data, pos]);

  function alternarSino(f: Favorito) {
    const ligar = !f.alertaLigado;
    sino.mutate(
      { postoId: f.postoId, ligar },
      {
        onSuccess: async () => {
          if (!ligar) return toast({ titulo: 'Alerta desligado', texto: f.nome });
          const push = await estadoPush().catch(() => 'sem-suporte' as const);
          toast(
            push === 'ligado'
              ? { titulo: 'Alerta ligado', texto: `Você recebe um aviso quando ${f.nome} mudar.` }
              : { titulo: 'Alerta ligado', texto: 'Ele aparece em Alertas. Para chegar no celular, ligue as notificações.' },
          );
        },
        onError: () => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: 'Confira a internet e tente de novo.' }),
      },
    );
  }

  let conteudo;
  if (!usuarioId) {
    conteudo = <SemConta aba="favoritos" texto="Entre para guardar seus postos de sempre e saber quando o status deles mudar." />;
  } else if (favoritos.isPending) {
    conteudo = <div className="conta-carregando" aria-busy="true" />;
  } else if (favoritos.isError && lista.length === 0) {
    conteudo = (
      <div className="conta-vazio">
        <p className="t-corpo">Não deu para carregar os favoritos. Confira a internet e tente de novo.</p>
        <Botao onClick={() => favoritos.refetch()}>Tentar de novo</Botao>
      </div>
    );
  } else if (lista.length === 0) {
    conteudo = (
      <div className="conta-vazio">
        <Heart size={24} aria-hidden="true" className="c-brasa" />
        <p className="t-corpo">Nenhum favorito ainda. Toque no coração de um posto para guardar aqui.</p>
        <Botao icone={IconeMapa} onClick={() => navegar('/')}>
          Ver o mapa
        </Botao>
      </div>
    );
  } else {
    conteudo = (
      <ul className="favoritos">
        {lista.map((f) => (
          <li key={f.postoId} className="cartao favorito">
            <Link href={`/posto/${f.postoId}`} className="favorito-link">
              <span className="t-subtitulo favorito-nome">{f.nome}</span>
              <span className="favorito-status">
                <ChipStatus status={f.status} />
                <span className="t-apoio c-secundario">{linhaConfirmacao(f.status, f.confirmadoEm, f.confirmacoes)}</span>
              </span>
              <span className="t-apoio c-secundario numero">{linhaLocal(f, pos)}</span>
            </Link>
            <button
              type="button"
              className={`favorito-sino${f.alertaLigado ? ' favorito-sino--ligado' : ''}`}
              aria-pressed={f.alertaLigado}
              aria-label={`Alerta de ${f.nome}`}
              onClick={() => alternarSino(f)}
            >
              <Bell size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="tela tela--com-nav">
      <main className="tela-corpo conta-lista">
        <header className="bloco-titulo">
          <h1 className="t-titulo">Favoritos</h1>
          <p className="t-corpo c-secundario">Seus postos de sempre. Ligue o sino para ser avisado quando o status mudar.</p>
        </header>
        {conteudo}
      </main>
      <NavegacaoInferior ativa="favoritos" />
    </div>
  );
}
