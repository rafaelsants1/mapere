// Mensagens de erro em português para a tela. O erro técnico vai sempre para o console
// em quem chama; aqui só se escolhe o texto que a pessoa lê.

type Contexto = 'cadastro' | 'entrar' | 'modelos' | 'veiculo' | 'leitura' | 'sair';

export const AVISO_CONFIRMACAO =
  'A confirmação de e-mail está ligada no Supabase. Desligue em Authentication > Email > Confirm email.';

export const AVISO_JA_TEM_CONTA = 'Esse e-mail já tem conta. Use Entrar.';

const padrao: Record<Contexto, string> = {
  cadastro: 'Não deu para criar a conta. Tente de novo.',
  entrar: 'Não deu para entrar. Tente de novo.',
  modelos: 'Não deu para carregar os modelos. Tente de novo.',
  veiculo: 'Não deu para salvar o veículo. Tente de novo.',
  leitura: 'Não deu para ler do banco. Tente de novo.',
  sair: 'Não deu para sair. Tente de novo.',
};

interface ErroConhecido {
  code?: string;
  status?: number;
  message?: string;
  name?: string;
}

export function mensagemDeErro(erro: unknown, contexto: Contexto): string {
  const e: ErroConhecido = typeof erro === 'object' && erro !== null ? (erro as ErroConhecido) : {};
  const codigo = e.code ?? '';
  const texto = (e.message ?? '').toLowerCase();

  if (
    e.name === 'AuthRetryableFetchError' ||
    texto.includes('failed to fetch') ||
    texto.includes('fetch failed') ||
    texto.includes('networkerror') ||
    texto.includes('load failed')
  ) {
    return 'Sem conexão com o Supabase. Confira a internet e tente de novo.';
  }

  switch (codigo) {
    case 'user_already_exists':
    case 'email_exists':
      return AVISO_JA_TEM_CONTA;
    case 'email_address_not_authorized':
      return AVISO_CONFIRMACAO;
    case 'email_not_confirmed':
      return 'Esse e-mail ainda não foi confirmado. Crie a conta de novo com a confirmação de e-mail desligada no Supabase.';
    case 'weak_password':
      return 'A senha precisa ter pelo menos 6 caracteres.';
    case 'email_address_invalid':
      return 'Esse e-mail não foi aceito. Confira se está escrito certo.';
    case 'invalid_credentials':
      return 'E-mail ou senha não conferem.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
    case 'signup_disabled':
      return 'O cadastro está desligado no Supabase.';
    case 'email_provider_disabled':
      return 'O login por e-mail está desligado no Supabase. Ligue em Authentication > Email > Enable Email provider.';
    case '42501':
      return 'O banco recusou a gravação. Saia, entre de novo e tente outra vez.';
    case 'PGRST301':
    case 'PGRST303':
    case 'session_not_found':
    case 'refresh_token_not_found':
      return 'A sessão expirou. Saia e entre de novo.';
  }

  if (texto.includes('already registered')) return AVISO_JA_TEM_CONTA;
  if (e.status === 429) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  return padrao[contexto];
}
