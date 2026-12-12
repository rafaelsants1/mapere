// Rotas do app (wouter).
import { useEffect, type ReactNode } from 'react';
import { Redirect, Route, Switch, useLocation } from 'wouter';
import { configOk } from './lib/supabase';
import { fecharAbertura } from './lib/abertura';
import { sincronizarPush } from './lib/push';
import { estaExplorando, useSessao } from './dados/contextoSessao';
import { BoasVindas, Carregando } from './telas/acesso/Inicio';
import { Conta, NovaSenha, ReativarConta, RecuperarSenha } from './telas/acesso/Conta';
import { PermissaoLocalizacao, PermissaoNotificacao } from './telas/acesso/Permissoes';
import { EscolherModelo, InformarPlugue, SeuVeiculo } from './telas/veiculo/Veiculo';
import { Mapa } from './telas/mapa/Mapa';
import { Filtros } from './telas/mapa/Filtros';
import { Busca } from './telas/mapa/Busca';
import { Detalhe } from './telas/posto/Detalhe';
import { CheckIn } from './telas/posto/CheckIn';
import { Reportar } from './telas/posto/Reportar';
import { Rota } from './telas/posto/Rota';
import { useFilaDeRelatos } from './dados/envios';
import { useTempoReal } from './dados/alertas';
import { Favoritos } from './telas/conta/Favoritos';
import { Alertas } from './telas/conta/Alertas';
import { Notificacoes } from './telas/conta/Notificacoes';
import { Aparencia, Perfil } from './telas/perfil/Perfil';
import { EditarPerfil } from './telas/perfil/EditarPerfil';
import { ExcluirConta, Privacidade } from './telas/perfil/Privacidade';
import { Contribuicoes } from './telas/perfil/Contribuicoes';
import { Documento, Licencas, Sobre } from './telas/perfil/Sobre';
import { PainelBanco } from './legado/PainelBanco';

// Rota que precisa de conta: sem sessão, vai para Entrar e volta para cá depois.
function ComConta({ children }: { children: (usuarioId: string) => ReactNode }) {
  const { usuarioId } = useSessao();
  const [local] = useLocation();
  if (!usuarioId) return <Redirect to={`/entrar?depois=${encodeURIComponent(local)}`} replace />;
  return <>{children(usuarioId)}</>;
}

function PainelDoBanco({ usuarioId }: { usuarioId: string }) {
  const [, navegar] = useLocation();
  return (
    <div className="legado">
      <div className="palco">
        <main className="app tema-noite">
          <PainelBanco usuarioId={usuarioId} aoTrocarVeiculo={() => navegar('/veiculo?depois=/banco')} />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const { sessao, usuarioId, iniciando, recuperando } = useSessao();
  const [local, navegar] = useLocation();

  // Cada tela começa do topo.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [local]);

  // A abertura sai quando a sessão está pronta; o mapa (/) a tira ele mesmo, quando os postos chegam.
  useEffect(() => {
    if (!configOk || (!iniciando && local !== '/')) fecharAbertura();
  }, [iniciando, local]);

  // Link de "Esqueci minha senha": o Supabase abre a sessão de recuperação e a tela pede a senha nova.
  useEffect(() => {
    if (recuperando && local !== '/nova-senha') navegar('/nova-senha', { replace: true });
  }, [recuperando, local, navegar]);

  // Relatos que ficaram no aparelho sem internet (tela 26) saem sozinhos quando a rede volta.
  useFilaDeRelatos(usuarioId);
  // Mudanças de posto e alertas novos chegam na hora (Realtime em posto e alerta).
  useTempoReal(usuarioId);

  // A inscrição de push deste aparelho volta para o banco a cada abertura com conta.
  useEffect(() => {
    if (usuarioId) sincronizarPush().catch((e) => console.warn('[Mapere] sincronizarPush', e));
  }, [usuarioId]);

  if (!configOk) {
    return (
      <main className="tela">
        <div className="tela-corpo provisoria">
          <p className="aviso-erro" role="alert">
            Falta o arquivo .env com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Copie o .env.example e preencha.
          </p>
        </div>
      </main>
    );
  }
  if (iniciando) return <Carregando />;

  return (
    <Switch>
      <Route path="/boas-vindas">{sessao ? <Redirect to="/" replace /> : <BoasVindas />}</Route>
      <Route path="/criar-conta">
        <Conta modo="criar" />
      </Route>
      <Route path="/entrar">
        <Conta modo="entrar" />
      </Route>
      <Route path="/recuperar-senha" component={RecuperarSenha} />
      <Route path="/nova-senha">
        <NovaSenha temSessao={Boolean(sessao)} />
      </Route>
      <Route path="/reativar-conta">
        <ComConta>{(id) => <ReativarConta usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/permissoes/localizacao" component={PermissaoLocalizacao} />
      <Route path="/permissoes/notificacao" component={PermissaoNotificacao} />

      <Route path="/veiculo">
        <ComConta>{(id) => <SeuVeiculo usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/veiculo/modelo">
        <ComConta>{(id) => <EscolherModelo usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/veiculo/manual">
        <ComConta>{(id) => <InformarPlugue usuarioId={id} />}</ComConta>
      </Route>

      <Route path="/banco">
        <ComConta>{(id) => <PainelDoBanco usuarioId={id} />}</ComConta>
      </Route>

      <Route path="/filtros" component={Filtros} />
      <Route path="/busca" component={Busca} />
      <Route path="/posto/:id/checkin">
        {(params) => <ComConta>{(uid) => <CheckIn key={params.id} id={params.id} usuarioId={uid} />}</ComConta>}
      </Route>
      <Route path="/posto/:id/reportar">
        {(params) => <ComConta>{(uid) => <Reportar key={params.id} id={params.id} usuarioId={uid} />}</ComConta>}
      </Route>
      <Route path="/posto/:id/rota">{(params) => <Rota key={params.id} id={params.id} />}</Route>
      <Route path="/posto/:id">{(params) => <Detalhe key={params.id} id={params.id} />}</Route>

      <Route path="/favoritos" component={Favoritos} />
      <Route path="/alertas" component={Alertas} />
      <Route path="/notificacoes">
        <ComConta>{(id) => <Notificacoes usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/perfil/editar">
        <ComConta>{(id) => <EditarPerfil usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/perfil/senha">
        <ComConta>{() => <NovaSenha temSessao voltarPara="/perfil/editar" depois="/perfil/editar" />}</ComConta>
      </Route>
      <Route path="/perfil/privacidade">
        <ComConta>{(id) => <Privacidade usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/perfil/excluir">
        <ComConta>{(id) => <ExcluirConta usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/perfil/contribuicoes">
        <ComConta>{(id) => <Contribuicoes usuarioId={id} />}</ComConta>
      </Route>
      <Route path="/perfil/aparencia" component={Aparencia} />
      <Route path="/perfil/sobre/termos">
        <Documento doc="termos" />
      </Route>
      <Route path="/perfil/sobre/privacidade">
        <Documento doc="privacidade" />
      </Route>
      <Route path="/perfil/sobre/licencas" component={Licencas} />
      <Route path="/perfil/sobre" component={Sobre} />
      <Route path="/perfil" component={Perfil} />
      <Route path="/">{!sessao && !estaExplorando() ? <Redirect to="/boas-vindas" replace /> : <Mapa />}</Route>
      <Route>
        <Redirect to="/" replace />
      </Route>
    </Switch>
  );
}
