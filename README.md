# Mapere · demo

Demonstração do Mapere com três telas: **Criar conta**, **Escolha o modelo** e **Perfil**. O Perfil tem o painel "Direto do banco", que mostra o que ficou gravado no Supabase. Mapa, check-in e o restante do app ficam para depois.

Vite + React + TypeScript, com `@supabase/supabase-js` e a chave publishable. O banco já existe, e a demo não cria nem altera nada no schema.

## Como rodar

```bash
npm install
cp .env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

Abra o endereço que o Vite mostrar (normalmente http://localhost:5173).

## Pré-requisito: "Confirm email" desligado

No painel do Supabase, abra **Authentication > Sign In / Providers > Email** e desligue **Confirm email**.

Se ele estiver ligado, o `signUp` não devolve sessão, a pessoa não fica logada e o RLS barra a gravação do veículo. O app avisa na Tela A: "A confirmação de e-mail está ligada no Supabase."

Para conferir sem abrir o painel, rode o comando abaixo. A resposta precisa trazer `"mailer_autoconfirm":true`.

```bash
curl -s "$VITE_SUPABASE_URL/auth/v1/settings" -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY"
```

## Roteiro de apresentação

1. Abra o app no navegador. Em outra aba, abra o Table Editor do Supabase na tabela `usuario`, ainda sem a pessoa nova.
2. Crie a conta ao vivo com o nome de alguém da plateia.
3. Escolha um BYD e mostre a frase "Os conectores do carro são preenchidos sozinhos.": os plugues do modelo aparecem sozinhos embaixo da lista.
4. Na tela Perfil, mostre o painel "Direto do banco": o JSON de `usuario`, `veiculo` e `veiculo_plugue`, com o horário de cada leitura.
5. Atualize o Table Editor. A linha nova aparece em `usuario`, criada pelo trigger, e em `veiculo`.

Para repetir com outra pessoa, toque em **Sair**.

Observação: no catálogo atual, os 5 BYDs têm os mesmos conectores (CCS2 e Tipo 2). Ao trocar de carro, as linhas de `veiculo_plugue` são apagadas e gravadas de novo com o mesmo conteúdo. No painel, o que muda é `veiculo.modelo_id` e `potencia_max_kw`.

## Depois da apresentação

Apague as contas de teste em **Authentication > Users**. A exclusão vai em cascata para `usuario`, `veiculo` e `veiculo_plugue`.

## Estrutura

- `src/lib/supabase.ts`: cliente, com URL e chave lidas só do `.env`.
- `src/lib/tipos.ts`: tipos escritos à mão a partir das colunas do banco.
- `src/telas/`: `CriarConta` (Tela A), `EscolherModelo` (Tela B) e `Perfil` (Tela C).
- `src/styles/tokens.css` e `public/fonts/`: copiados da landing (`mapere-landing-page`).
