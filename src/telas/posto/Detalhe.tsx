// Telas 02 (livre/ocupado), 16 (com defeito) e 27 (sem informação) · Detalhe do posto.
import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Camera, ChevronLeft, Flag, Heart, MapPinCheck, Navigation, Plug } from 'lucide-react';
import { Botao, BotaoRedondo, ChipStatus } from '../../ui/controles';
import { useToast } from '../../ui/toast';
import { useSessao } from '../../dados/contextoSessao';
import { apelidoDoCarro, useVeiculo } from '../../dados/veiculo';
import { agruparConectores, useFavorito, usePosto, useRelatos, type DetalhePosto, type Relato } from '../../dados/posto';
import { usePostosProximos } from '../../dados/postos';
import { urlDaFoto } from '../../dados/envios';
import { useOnline } from '../../dados/ambiente';
import { distanciaM, formatarDistancia, linkRota } from '../../lib/geo';
import { voltarComTransicao } from '../../lib/transicao';
import { STATUS, confirmacoesTexto, horaCurta, statusDe, tempoRelativo, type StatusBanco } from '../../lib/status';
import { MOTIVOS } from '../../lib/motivos';
import { formatarKw, rotuloPlugue } from '../../lib/plugues';
import type { TipoPlugue } from '../../lib/tipos';
import './posto.css';

const AC: TipoPlugue[] = ['tipo_1', 'tipo_2'];
const HORA = 60 * 60 * 1000;
const preco = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function relatosNasUltimas(relatos: Relato[], horas: number) {
  const limite = Date.now() - horas * HORA;
  return relatos.filter((r) => new Date(r.criadoEm).getTime() >= limite);
}

// "Compatível com seu BYD Dolphin" ou "Serve no seu BYD Dolphin só pelo Tipo 2"
function seloCompatibilidade(posto: DetalhePosto, doCarro: TipoPlugue[], nomeCarro: string) {
  const comuns = posto.plugues.filter((t) => doCarro.includes(t));
  if (comuns.length === 0) return { ok: false, texto: `Não serve no seu ${nomeCarro}` };
  const carroTemDc = doCarro.some((t) => !AC.includes(t));
  const soAc = comuns.every((t) => AC.includes(t));
  if (carroTemDc && soAc) return { ok: true, texto: `Serve no seu ${nomeCarro} só pelo ${rotuloPlugue[comuns[0]]}` };
  return { ok: true, texto: `Compatível com seu ${nomeCarro}` };
}

function frasePlugues(plugues: (StatusBanco | null)[]) {
  const livres = plugues.filter((s) => s === 'livre').length;
  const ocupados = plugues.filter((s) => s === 'ocupado').length;
  const n = plugues.length;
  if (livres > 0) return `${livres} de ${n} ${livres === 1 ? 'livre' : 'livres'}`;
  if (ocupados > 0) return `${ocupados} de ${n} ${ocupados === 1 ? 'ocupado' : 'ocupados'}`;
  return n === 1 ? '1 plugue' : `${n} plugues`;
}

export function Detalhe({ id }: { id: string }) {
  const [, navegar] = useLocation();
  const toast = useToast();
  const online = useOnline();
  const { usuarioId } = useSessao();
  const posto = usePosto(id);
  const veiculo = useVeiculo(usuarioId);
  const relatos = useRelatos(id, Boolean(usuarioId));
  const { favorito, alternar } = useFavorito(usuarioId, id);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const p = posto.data;
  const vizinhos = usePostosProximos(p ? { lat: p.lat, lng: p.lng } : null, 10);

  const doCarro = useMemo(() => veiculo.data?.plugues ?? [], [veiculo.data]);
  const nomeCarro =
    (usuarioId && apelidoDoCarro(usuarioId)) ||
    (veiculo.data?.modelo ? `${veiculo.data.modelo.marca} ${veiculo.data.modelo.modelo}` : 'carro');

  // Com defeito: a alternativa é o posto livre e compatível mais perto deste.
  const alternativa = useMemo(() => {
    if (!p || p.status !== 'defeito') return null;
    return (
      (vizinhos.data ?? [])
        .filter(
          (v) => v.id !== p.id && v.status === 'livre' && (doCarro.length === 0 || v.plugues.some((t) => doCarro.includes(t))),
        )
        .map((v) => ({ ...v, distanciaM: distanciaM(p, v) }))
        .sort((a, b) => a.distanciaM - b.distanciaM)[0] ?? null
    );
  }, [p, vizinhos.data, doCarro]);

  if (posto.isPending) return <div className="tela" aria-busy="true" />;
  if (!p) {
    return (
      <div className="tela">
        <main className="tela-corpo">
          <BotaoRedondo icone={ChevronLeft} rotulo="Voltar" onClick={() => navegar('/')} />
          <h1 className="t-titulo-medio">{posto.isError ? 'Não deu para abrir o posto' : 'Posto não encontrado'}</h1>
          <p className="t-corpo c-secundario">
            {posto.isError ? 'Confira a internet e tente de novo.' : 'Ele pode ter saído do mapa. Volte e escolha outro.'}
          </p>
          {posto.isError && <Botao onClick={() => posto.refetch()}>Tentar de novo</Botao>}
        </main>
      </div>
    );
  }

  const status = online ? p.status : 'seminfo';
  const lista = relatos.data ?? [];
  const recentes = relatosNasUltimas(lista, 2);
  const doDefeito = recentes.length > 0 ? recentes : relatosNasUltimas(lista, 24);
  const ultimaFoto = lista.find((r) => r.fotoPath);
  const selo = usuarioId && doCarro.length > 0 ? seloCompatibilidade(p, doCarro, nomeCarro) : null;

  let linhaStatus: string;
  if (status === 'defeito' && doDefeito.length > 0) {
    const janela = recentes.length > 0 ? 'nas últimas 2 h' : 'nas últimas 24 h';
    linhaStatus = `${doDefeito.length === 1 ? '1 relato' : `${doDefeito.length} relatos`} ${janela} · último ${tempoRelativo(doDefeito[0].criadoEm)}`;
  } else if (status === 'seminfo') {
    linhaStatus = p.confirmadoEm ? `Última confirmação ${tempoRelativo(p.confirmadoEm)}` : 'Ninguém confirmou ainda';
  } else {
    linhaStatus = `Confirmado ${tempoRelativo(p.confirmadoEm)} · ${confirmacoesTexto(Math.max(1, p.confirmacoes))}`;
  }

  // Motivo mais citado entre os relatos que sustentam o defeito.
  let motivo: { nome: string; detalhe: string; vezes: number } | null = null;
  if (status === 'defeito' && doDefeito.length > 0) {
    const contagem = new Map<keyof typeof MOTIVOS, number>();
    for (const r of doDefeito) contagem.set(r.motivo, (contagem.get(r.motivo) ?? 0) + 1);
    const [maisCitado, vezes] = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0];
    motivo = { ...MOTIVOS[maisCitado], vezes };
  }

  function favoritar() {
    if (!usuarioId) {
      toast({ titulo: 'Entre para favoritar', texto: 'Com conta, você recebe alerta quando este posto mudar.' });
      return;
    }
    alternar.mutate(!favorito, {
      onSuccess: (ligou) =>
        toast(
          ligou
            ? { titulo: 'Posto nos favoritos', texto: 'Ligue o alerta em Favoritos para saber quando ele mudar.' }
            : { titulo: 'Saiu dos favoritos' },
        ),
      onError: () => toast({ titulo: 'Não deu para salvar', texto: 'Confira a internet e tente de novo.', tipo: 'erro' }),
    });
  }

  const grupos = agruparConectores(p.conectores);
  const local = [p.endereco, p.bairro].filter(Boolean).join(', ');
  const cidade = [p.cidade, p.uf].filter(Boolean).join(', ');
  const fotoRecente = ultimaFoto ? relatosNasUltimas([ultimaFoto], 7 * 24).length > 0 : false;
  // Foto de hoje aparece grande (02); mais antiga fica no cartão ao lado do preço (16).
  const fotoGrande = ultimaFoto?.fotoPath && !fotoFalhou && relatosNasUltimas([ultimaFoto], 12).length > 0 ? ultimaFoto : null;

  return (
    <div className="tela tela--posto">
      <main className="tela-corpo posto">
        <div className="posto-topo">
          <BotaoRedondo
            icone={ChevronLeft}
            rotulo="Voltar"
            onClick={() => (history.length > 1 ? voltarComTransicao() : navegar('/'))}
          />
          <BotaoRedondo
            icone={Heart}
            rotulo={favorito ? 'Tirar dos favoritos' : 'Favoritar'}
            ativo={favorito}
            className={favorito ? 'redondo--favorito' : ''}
            onClick={favoritar}
          />
        </div>

        <header className="posto-nome">
          <h1 className="t-titulo-grande">{p.nome}</h1>
          <p className="t-corpo c-secundario">{[local, cidade].filter(Boolean).join(' · ')}</p>
        </header>

        <div className="posto-status">
          <ChipStatus status={status} grande />
          <p className="t-corpo c-secundario">{online ? linhaStatus : 'Sem internet: o status pode ter mudado'}</p>
        </div>

        {motivo && (
          <section className="posto-motivo" aria-label="Motivo mais citado">
            <p className="t-rotulo c-secundario">Motivo mais citado</p>
            <p className="t-destaque">{motivo.nome}</p>
            <p className="t-apoio c-secundario">
              {motivo.detalhe} · {motivo.vezes} de {doDefeito.length} {doDefeito.length === 1 ? 'relato' : 'relatos'}
            </p>
          </section>
        )}

        {status === 'seminfo' && online && (
          <p className="posto-explicacao t-corpo">
            {p.ultimoStatus && p.confirmadoEm
              ? `Ninguém confirmou nas últimas 24 h. A última confirmação dizia ${STATUS[statusDe(p.ultimoStatus)].nome}, mas pode ter mudado.`
              : 'Ninguém confirmou este posto ainda. O primeiro check-in ajuda quem vem depois.'}
          </p>
        )}

        {selo && (
          <p className={`posto-selo t-corpo-forte${selo.ok ? '' : ' posto-selo--nao'}`}>
            <Plug size={16} aria-hidden="true" />
            {selo.texto}
          </p>
        )}

        <div className={`posto-cartoes${usuarioId && !fotoGrande ? ' posto-cartoes--dois' : ''}`}>
          <div className={`cartao posto-cartao${fotoGrande || !usuarioId ? ' posto-cartao--linha' : ''}`}>
            <p className="t-rotulo c-secundario">Preço</p>
            <p className="posto-cartao-valor">
              <span className="t-botao numero">{p.precoKwh != null ? `${preco.format(p.precoKwh)}/kWh` : 'Não informado'}</span>
              <span className="t-apoio c-secundario">{p.precoKwh != null ? 'informado pela rede' : 'a rede não divulga'}</span>
            </p>
          </div>
          {usuarioId && !fotoGrande && (
            <div className="cartao posto-cartao">
              <p className="t-rotulo c-secundario">Foto</p>
              {ultimaFoto && fotoRecente ? (
                <>
                  <p className="t-botao">{tempoRelativo(ultimaFoto.criadoEm)}</p>
                  <p className="t-apoio c-secundario posto-cartao-foto">
                    <Camera size={14} aria-hidden="true" /> enviada às {horaCurta(ultimaFoto.criadoEm)}
                  </p>
                </>
              ) : (
                <>
                  <p className="t-botao">Sem foto recente</p>
                  <p className="t-apoio c-secundario">
                    {ultimaFoto
                      ? `a última é ${tempoRelativo(ultimaFoto.criadoEm).replace(/^há /, 'de ')}`
                      : 'mande uma no relato'}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {fotoGrande?.fotoPath && (
          <figure className="posto-foto">
            <img
              src={urlDaFoto(fotoGrande.fotoPath)}
              alt="Foto do carregador enviada num relato"
              loading="lazy"
              onError={() => setFotoFalhou(true)}
            />
            <figcaption className="t-apoio c-secundario">
              <Camera size={16} aria-hidden="true" /> Foto enviada {tempoRelativo(fotoGrande.criadoEm)}
            </figcaption>
          </figure>
        )}

        {grupos.length > 0 && (
          <section className="posto-conectores" aria-labelledby="titulo-conectores">
            <h2 id="titulo-conectores" className="t-subtitulo">
              Conectores
            </h2>
            <ul>
              {grupos.map((g) => {
                const confirmado = status === 'livre' || status === 'ocupado';
                const temDefeito = g.plugues.includes('defeito');
                const motivoDoGrupo = temDefeito && doDefeito[0] ? MOTIVOS[doDefeito[0].motivo].nome : null;
                let sub: string;
                if (confirmado) sub = frasePlugues(g.plugues);
                else if (status === 'defeito') sub = motivoDoGrupo ?? 'Sem confirmação hoje';
                else sub = g.plugues.length === 1 ? '1 plugue' : `${g.plugues.length} plugues`;
                return (
                  <li key={`${g.tipo}${g.potenciaKw}`} className="cartao posto-conector">
                    <span className="posto-conector-icone" aria-hidden="true">
                      <Plug size={20} />
                    </span>
                    <span className="posto-conector-texto">
                      <span className="t-corpo-forte numero">
                        {rotuloPlugue[g.tipo]} · {formatarKw(g.potenciaKw)}
                      </span>
                      <span className="t-apoio c-secundario">{sub}</span>
                    </span>
                    {confirmado ? (
                      <span className="posto-plugues" role="img" aria-label={frasePlugues(g.plugues)}>
                        {g.plugues.map((s, i) => (
                          <span key={i} style={{ background: STATUS[statusDe(s)].cor }} />
                        ))}
                      </span>
                    ) : (
                      <ChipStatus status={status === 'defeito' && temDefeito ? 'defeito' : 'seminfo'} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {alternativa && (
          <Link href={`/posto/${alternativa.id}`} className="cartao posto-alternativa">
            <span className="posto-alternativa-texto">
              <span className="t-rotulo c-secundario numero">
                Alternativa compatível · {formatarDistancia(alternativa.distanciaM)}
              </span>
              <span className="t-corpo-forte">{alternativa.nome}</span>
              <span className="posto-alternativa-linha">
                <ChipStatus status={alternativa.status} />
                <span className="t-apoio c-secundario">{tempoRelativo(alternativa.confirmadoEm)}</span>
              </span>
            </span>
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        )}

        {status === 'seminfo' && (
          <p className="posto-convite t-corpo">
            <MapPinCheck size={22} aria-hidden="true" />
            Está perto? Seu check-in tira o posto do cinza para quem vem depois.
          </p>
        )}
      </main>

      <footer className="rodape-fixo">
        <Botao icone={MapPinCheck} onClick={() => navegar(`/posto/${p.id}/checkin`)}>
          Fazer check-in
        </Botao>
        <Botao
          tipo="secundario"
          className="botao--contorno-forte"
          icone={Flag}
          onClick={() => navegar(`/posto/${p.id}/reportar`)}
        >
          Reportar problema
        </Botao>
        <a
          className="botao botao--secundario botao--contorno-forte"
          href={linkRota(p, p.nome)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={20} aria-hidden="true" />
          Abrir rota no mapa
        </a>
      </footer>
    </div>
  );
}
