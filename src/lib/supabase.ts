import { createClient } from '@supabase/supabase-js';

// URL e chave publishable vêm só do .env (nunca do código).
const url = import.meta.env.VITE_SUPABASE_URL;
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Sem o .env o app mostra um aviso legível em vez de tela branca.
export const configOk = Boolean(url && chave);

export const supabase = createClient(url || 'http://env-faltando.invalid', chave || 'env-faltando', {
  auth: {
    persistSession: true, // a sessão volta ao recarregar a página
    autoRefreshToken: true,
  },
});
