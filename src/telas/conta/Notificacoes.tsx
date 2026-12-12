// Tela 19 · Notificações: o push deste aparelho, quando avisar (usuario.avisar_*) e o sino de cada favorito.
import { useEffect, useMemo, useState } from 'react';
import { Bell } from 'lucide-react';
import { CaixaMarcar, ChipStatus, Interruptor } from '../../ui/controles';
import { Topo } from '../../ui/estrutura';
import { useToast } from '../../ui/toast';
import { useLocalizacao } from '../../dados/ambiente';
import { useAjustesAviso, type AjustesAviso } from '../../dados/alertas';
import { linhaLocal, ordenarFavoritos, useFavoritos, useSino } from '../../dados/posto';
import { ativarPush, desativarPush, estadoPush, type EstadoPush } from '../../lib/push';
import type { StatusBanco } from '../../lib/status';
import './conta.css';

const QUANDO: { campo: keyof AjustesAviso; status: StatusBanco; texto: string }[] = [
  { campo: 'avisar_livre', status: 'livre', texto: 'Avisar ao ficar livre' },
  { campo: 'avisar_ocupado', status: 'ocupado', texto: 'Avisar ao ficar ocupado' },
  { campo: 'avisar_defeito', status: 'defeito', texto: 'Avisar ao ficar com defeito ou voltar a funcionar' },
];

const TEXTO_PUSH: Record<EstadoPush, string> = {
  ligado: 'Avisos dos postos com o sino ligado',
  desligado: 'Avisos dos postos com o sino ligado',
  bloqueado: 'Bloqueadas neste navegador. Libere nos ajustes do site para receber.',
  'precisa-instalar': 'No iPhone, adicione o Mapere à Tela de Início para receber os avisos.',
  'sem-suporte': 'Este navegador não recebe notificações. Os alertas continuam na aba Alertas.',
};

export function Notificacoes({ usuarioId }: { usuarioId: string }) {
  const toast = useToast();
  const { pos } = useLocalizacao();
  const { ajustes, mudar } = useAjustesAviso(usuarioId);
  const favoritos = useFavoritos(usuarioId);
  const sino = useSino(usuarioId);
  const [push, setPush] = useState<EstadoPush | null>(null);
  const [mudandoPush, setMudandoPush] = useState(false);

  useEffect(() => {
    let ativo = true;
    estadoPush()
      .then((e) => ativo && setPush(e))
      .catch(() => ativo && setPush('sem-suporte'));
    return () => {
      ativo = false;
    };
  }, []);

  // Chamado direto no toque: o Safari só pede permissão a partir de um gesto.
  async function alternarPush(ligar: boolean) {
    setMudandoPush(true);
    try {
      if (ligar) {
        const novo = await ativarPush();
        setPush(novo);
        if (novo !== 'ligado') toast({ tipo: 'erro', titulo: 'Notificações desligadas', texto: TEXTO_PUSH[novo] });
      } else {
        await desativarPush();
        setPush('desligado');
      }
    } catch (e) {
      console.error('[Mapere] push', e);
      toast({ tipo: 'erro', titulo: 'Não deu para mudar', texto: 'Confira a internet e tente de novo.' });
    } finally {
      setMudandoPush(false);
    }
  }

  function marcar(campo: keyof AjustesAviso, valor: boolean) {
    mudar.mutate(
      { [campo]: valor },
      { onError: () => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: 'Confira a internet e tente de novo.' }) },
    );
  }

  const lista = useMemo(() => ordenarFavoritos(favoritos.data, pos), [favoritos.data, pos]);
  const comSino = lista.filter((f) => f.alertaLigado).length;
  const pushDisponivel = push === 'ligado' || push === 'desligado';

  return (
    <div className="tela">
      <main className="tela-corpo notificacoes">
        <Topo titulo="Notificações" />

        <section className="cartao notificacoes-push">
          <Bell size={22} aria-hidden="true" />
          <span className="notificacoes-push-texto">
            <span className="t-corpo-forte">Alertas de status</span>
            <span className="t-apoio c-secundario">{push ? TEXTO_PUSH[push] : 'Avisos dos postos com o sino ligado'}</span>
          </span>
          <Interruptor
            ligado={push === 'ligado'}
            aoMudar={alternarPush}
            rotulo="Alertas de status neste celular"
            disabled={!pushDisponivel || mudandoPush}
          />
        </section>

        <section className="notificacoes-bloco" aria-labelledby="titulo-quando">
          <h2 id="titulo-quando" className="t-rotulo c-secundario">
            Avisar quando o posto
          </h2>
          <ul className="cartao notificacoes-lista">
            {QUANDO.map((q) => {
              const marcado = ajustes?.[q.campo] ?? false;
              return (
                <li key={q.campo}>
                  <label className="notificacoes-linha">
                    <input
                      type="checkbox"
                      className="sr"
                      checked={marcado}
                      disabled={!ajustes}
                      onChange={(e) => marcar(q.campo, e.target.checked)}
                    />
                    <CaixaMarcar marcada={marcado} />
                    <span className="t-corpo notificacoes-linha-texto">{q.texto}</span>
                    <ChipStatus status={q.status} />
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {lista.length > 0 && (
          <section className="notificacoes-bloco" aria-labelledby="titulo-postos">
            <h2 id="titulo-postos" className="t-rotulo c-secundario numero">
              Postos com alerta · {comSino} de {lista.length}
            </h2>
            <ul className="cartao notificacoes-lista">
              {lista.map((f) => (
                <li key={f.postoId} className="notificacoes-linha">
                  <span className="notificacoes-linha-texto">
                    <span className="t-corpo-forte">{f.nome}</span>
                    <span className="t-apoio c-secundario numero">{linhaLocal(f, pos)}</span>
                  </span>
                  <Interruptor
                    ligado={f.alertaLigado}
                    aoMudar={(ligar) =>
                      sino.mutate(
                        { postoId: f.postoId, ligar },
                        { onError: () => toast({ tipo: 'erro', titulo: 'Não deu para salvar', texto: f.nome }) },
                      )
                    }
                    rotulo={`Alerta de ${f.nome}`}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="t-apoio c-secundario">
          Para ligar o alerta de outro posto, favorite-o e toque no sino. As notificações também precisam estar ligadas nos
          ajustes do celular.
        </p>
      </main>
    </div>
  );
}
