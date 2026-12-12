import { useCallback, useEffect, useRef, useState } from 'react';
import './legado.css';
import { supabase } from '../lib/supabase';
import { mensagemDeErro } from '../lib/erros';
import { formatarKw, ordenarPlugues, rotuloPlugue } from '../lib/plugues';
import type { Usuario, VeiculoComModelo, VeiculoPlugue } from '../lib/tipos';
import { Logo } from '../marca/Logo';
import { IconePlugue } from './IconePlugue';
import { TituloTela } from './TituloTela';

interface Props {
  usuarioId: string;
  aoTrocarVeiculo: (modeloAtualId: string | null) => void;
}

interface Leitura<T> {
  dados: T;
  hora: Date;
}

interface Leituras {
  usuario: Leitura<Usuario | null>;
  veiculo: Leitura<VeiculoComModelo | null>;
  veiculoPlugue: Leitura<VeiculoPlugue[]>;
}

const COLUNAS_USUARIO = 'id, nome, email, mostrar_nome_checkin, avisar_livre, avisar_ocupado, avisar_defeito, criado_em';
const COLUNAS_VEICULO =
  'id, usuario_id, modelo_id, potencia_max_kw, criado_em, modelo_veiculo(id, marca, modelo, ano, potencia_max_kw, categoria)';

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const formatoHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// Lê as três tabelas. Lança o erro do Supabase se alguma leitura falhar.
async function lerTudo(usuarioId: string): Promise<Leituras> {
  const [rUsuario, rVeiculo] = await Promise.all([
    supabase.from('usuario').select(COLUNAS_USUARIO).eq('id', usuarioId).maybeSingle(),
    supabase.from('veiculo').select(COLUNAS_VEICULO).eq('usuario_id', usuarioId).maybeSingle(),
  ]);
  const horaA = new Date();
  if (rUsuario.error) throw rUsuario.error;
  if (rVeiculo.error) throw rVeiculo.error;

  const veiculo = rVeiculo.data as VeiculoComModelo | null;
  let plugues: VeiculoPlugue[] = [];
  if (veiculo) {
    const rPlugues = await supabase.from('veiculo_plugue').select('veiculo_id, tipo_plugue').eq('veiculo_id', veiculo.id);
    if (rPlugues.error) throw rPlugues.error;
    plugues = rPlugues.data as VeiculoPlugue[];
  }

  return {
    usuario: { dados: rUsuario.data as Usuario | null, hora: horaA },
    veiculo: { dados: veiculo, hora: horaA },
    veiculoPlugue: { dados: plugues, hora: new Date() },
  };
}

// Tela C · Perfil + Dados no banco. Tudo o que aparece aqui vem da leitura do banco.
export function PainelBanco({ usuarioId, aoTrocarVeiculo }: Props) {
  const [leituras, setLeituras] = useState<Leituras | null>(null);
  const [lendo, setLendo] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const pedido = useRef(0);

  // Só a leitura mais recente vale (cliques repetidos ou o efeito rodando duas vezes).
  const aplicarLeitura = useCallback((leitura: Promise<Leituras>) => {
    const este = ++pedido.current;
    leitura
      .then((resultado) => {
        if (este === pedido.current) setLeituras(resultado);
      })
      .catch((e: unknown) => {
        if (este !== pedido.current) return;
        console.error('[Mapere] leitura do banco', e);
        setErro(mensagemDeErro(e, 'leitura'));
      })
      .finally(() => {
        if (este === pedido.current) setLendo(false);
      });
  }, []);

  useEffect(() => {
    aplicarLeitura(lerTudo(usuarioId));
    return () => {
      pedido.current += 1; // descarta a resposta se a tela sair
    };
  }, [aplicarLeitura, usuarioId]);

  function recarregar() {
    setLendo(true);
    setErro(null);
    aplicarLeitura(lerTudo(usuarioId));
  }

  async function sair() {
    setSaindo(true);
    setErro(null);
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('[Mapere] signOut', error);
      setErro(mensagemDeErro(error, 'sair'));
      setSaindo(false);
    }
    // Sem erro, o onAuthStateChange do App volta para a Tela A.
  }

  const usuario = leituras?.usuario.dados ?? null;
  const veiculo = leituras?.veiculo.dados ?? null;
  const plugues = ordenarPlugues((leituras?.veiculoPlugue.dados ?? []).map((p) => p.tipo_plugue));

  return (
    <>
      <header className="topo">
        <Logo />
      </header>

      <TituloTela>Perfil</TituloTela>

      {!leituras && lendo && <p className="carregando">Lendo do banco…</p>}

      {leituras && (
        <section className="cartao" aria-label="Seus dados">
          {usuario ? (
            <>
              <p className="cartao-nome">{usuario.nome}</p>
              <p className="cartao-email">{usuario.email}</p>
              <p className="cartao-membro">Membro desde {formatoMes.format(new Date(usuario.criado_em))}</p>
            </>
          ) : (
            <p className="cartao-vazio">A linha em usuario não apareceu. Recarregue do banco.</p>
          )}

          <div className="cartao-carro">
            <h2 className="cartao-rotulo">Seu veículo</h2>
            {veiculo ? (
              <>
                <p className="carro-nome">
                  {veiculo.modelo_veiculo
                    ? `${veiculo.modelo_veiculo.marca} ${veiculo.modelo_veiculo.modelo}`
                    : 'Modelo fora do catálogo'}
                </p>
                <ul className="chips" aria-label="Conectores">
                  {plugues.map((tipo) => (
                    <li key={tipo} className="chip">
                      <IconePlugue />
                      {rotuloPlugue[tipo]}
                    </li>
                  ))}
                </ul>
                <p className="carro-potencia">
                  Potência máxima <span className="numero">{formatarKw(veiculo.potencia_max_kw)}</span>
                </p>
              </>
            ) : (
              <p className="cartao-vazio">Nenhum veículo salvo ainda.</p>
            )}
            <button
              className="botao-sec"
              type="button"
              onClick={() => aoTrocarVeiculo(veiculo?.modelo_id ?? null)}
              disabled={saindo}
            >
              {veiculo ? 'Trocar veículo' : 'Escolher veículo'}
            </button>
          </div>
        </section>
      )}

      <section className="banco" aria-labelledby="titulo-banco">
        <h2 id="titulo-banco" className="banco-titulo">
          Direto do banco
        </h2>
        <p className="apoio">As respostas do Supabase como chegaram, sem passar pelo estado do app.</p>

        <button className="botao" type="button" onClick={recarregar} disabled={lendo || saindo} aria-busy={lendo}>
          {lendo ? 'Recarregando…' : 'Recarregar do banco'}
        </button>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        {leituras && (
          <ol className="leituras">
            <Bloco tabela="usuario" leitura={leituras.usuario} lendo={lendo} />
            <Bloco tabela="veiculo" nota="com modelo_veiculo embutido" leitura={leituras.veiculo} lendo={lendo} />
            <Bloco tabela="veiculo_plugue" leitura={leituras.veiculoPlugue} lendo={lendo} />
          </ol>
        )}
      </section>

      <div className="rodape">
        <button className="botao-sec" type="button" onClick={sair} disabled={saindo || lendo}>
          {saindo ? 'Saindo…' : 'Sair'}
        </button>
      </div>
    </>
  );
}

interface BlocoProps {
  tabela: string;
  nota?: string;
  leitura: Leitura<unknown>;
  lendo: boolean;
}

function Bloco({ tabela, nota, leitura, lendo }: BlocoProps) {
  return (
    <li className="leitura" data-estado={lendo ? 'lendo' : 'lido'}>
      <span className="leitura-ponto" aria-hidden="true" key={leitura.hora.getTime()} />
      <div className="leitura-topo">
        <code className="leitura-tabela">{tabela}</code>
        <span className="leitura-hora">
          lido às <time dateTime={leitura.hora.toISOString()}>{formatoHora.format(leitura.hora)}</time>
        </span>
      </div>
      {nota && <p className="leitura-nota">{nota}</p>}
      <pre className="leitura-json">
        <code>{JSON.stringify(leitura.dados, null, 2)}</code>
      </pre>
    </li>
  );
}
