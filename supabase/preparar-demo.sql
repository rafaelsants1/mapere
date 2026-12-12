-- Cenário da demonstração (14/12). Rodar logo antes de apresentar: os horários são relativos a now().
-- Pode rodar quantas vezes quiser: apaga todos os check-ins e relatos dos 4 postos fictícios (inclusive os
-- dos ensaios, de qualquer conta) e os alertas das contas demo@ e demo2@, e recria.
--
-- Postos (os 4 fictícios; depois da importação do Open Charge Map, troque os ids abaixo):
--   Posto Fio de Luz (Jardins)       com defeito: CCS2 com defeito, Tipo 2 sem informação, 3 relatos
--                                    "Não iniciou a recarga" (o último com foto, se ela estiver no bucket)
--   Posto Via Expressa (13 de Julho) livre, 2 confirmações: a alternativa compatível perto do Fio de Luz
--   Posto Maré Mansa (Grageru)       ocupado
--   Eletroposto Atalaia              sem informação
-- Contas demo@ e demo2@: BYD Dolphin (CCS2 e Tipo 2), favoritos Fio de Luz e Via Expressa com sino e
-- Maré Mansa sem sino. Roteiro: demo@ faz o check-in "Livre" no Fio de Luz e demo2@ recebe o alerta.
--
-- Foto do relato: suba a imagem em fotos-report/demo/carregador-fio-de-luz.jpg antes de rodar.
-- Sem ela, o relato sai sem foto.

begin;

-- 1. Limpa os 4 postos fictícios (check-ins e relatos de qualquer conta) e os alertas das contas demo.
delete from public.alerta
 where usuario_id in (select id from public.usuario where email in ('demo@mapere.dev', 'demo2@mapere.dev'));
delete from public.report
 where posto_id in ('43bbd951-8100-4590-94ba-d7e3fed469be', '504d9391-426d-4362-9a47-e1b279164fa8',
                    'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ea7774fb-1ba5-4148-afca-2b816b7de299');
delete from public.checkin
 where posto_id in ('43bbd951-8100-4590-94ba-d7e3fed469be', '504d9391-426d-4362-9a47-e1b279164fa8',
                    'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ea7774fb-1ba5-4148-afca-2b816b7de299');

-- 2. Postos sem status: o gatilho aplicar_checkin recalcula tudo a partir dos check-ins abaixo.
update public.posto
   set status_atual = null, status_confirmado_em = null, confirmacoes = 0
 where id in ('43bbd951-8100-4590-94ba-d7e3fed469be', '504d9391-426d-4362-9a47-e1b279164fa8',
              'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ea7774fb-1ba5-4148-afca-2b816b7de299');

-- 3. Conectores do Fio de Luz como na tela 16: CCS2 com defeito, Tipo 2 sem informação.
update public.conector
   set status = case when tipo_plugue = 'ccs2' then 'defeito'::public.status_posto end
 where posto_id = '43bbd951-8100-4590-94ba-d7e3fed469be';

-- 4. Contas demo: ativas, avisos ligados, BYD Dolphin, favoritos e sinos.
update public.usuario
   set desativada_em = null, avisar_livre = true, avisar_ocupado = true, avisar_defeito = true,
       mostrar_nome_checkin = true
 where email in ('demo@mapere.dev', 'demo2@mapere.dev');

insert into public.veiculo (usuario_id, modelo_id, potencia_max_kw)
select u.id, m.id, m.potencia_max_kw
  from public.usuario u
  cross join public.modelo_veiculo m
 where u.email in ('demo@mapere.dev', 'demo2@mapere.dev')
   and m.marca = 'BYD' and m.modelo = 'Dolphin'
on conflict (usuario_id) do update
   set modelo_id = excluded.modelo_id, potencia_max_kw = excluded.potencia_max_kw;

delete from public.veiculo_plugue
 where veiculo_id in (select v.id from public.veiculo v join public.usuario u on u.id = v.usuario_id
                       where u.email in ('demo@mapere.dev', 'demo2@mapere.dev'));
insert into public.veiculo_plugue (veiculo_id, tipo_plugue)
select v.id, p.tipo_plugue
  from public.veiculo v
  join public.usuario u on u.id = v.usuario_id
  cross join (values ('ccs2'::public.tipo_plugue), ('tipo_2'::public.tipo_plugue)) p(tipo_plugue)
 where u.email in ('demo@mapere.dev', 'demo2@mapere.dev');

delete from public.favorito
 where usuario_id in (select id from public.usuario where email in ('demo@mapere.dev', 'demo2@mapere.dev'));
insert into public.favorito (usuario_id, posto_id, alerta_ligado, criado_em)
select u.id, f.posto_id, f.alerta, now() - interval '3 days'
  from public.usuario u
  cross join (values
    ('43bbd951-8100-4590-94ba-d7e3fed469be'::uuid, true),   -- Fio de Luz
    ('504d9391-426d-4362-9a47-e1b279164fa8'::uuid, true),   -- Via Expressa
    ('f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2'::uuid, false)   -- Maré Mansa
  ) f(posto_id, alerta)
 where u.email in ('demo@mapere.dev', 'demo2@mapere.dev');

-- 5. Relatos do Fio de Luz (sem autor), cada um logo antes do seu check-in de defeito ("com relato").
insert into public.report (usuario_id, posto_id, motivo, descricao, foto_path, criado_em) values
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'nao_iniciou_recarga',
   'O CCS2 encaixa, a tela pede para aguardar e a recarga não começa.', null, now() - interval '2 hours 1 minute'),
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'nao_iniciou_recarga',
   'Tentei duas vezes no CCS2 e nada. O Tipo 2 eu não testei.', null, now() - interval '56 minutes'),
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'nao_iniciou_recarga',
   'Erro de comunicação no CCS2, foto da tela abaixo.',
   (select name from storage.objects where bucket_id = 'fotos-report' and name = 'demo/carregador-fio-de-luz.jpg'),
   now() - interval '13 minutes');

-- 6. Check-ins sem autor, em ordem: o gatilho atualiza o posto e gera os alertas dos sinos.
insert into public.checkin (usuario_id, posto_id, status, motivo, criado_em) values
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'defeito', 'nao_iniciou_recarga', now() - interval '2 hours'),
  (null, 'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ocupado', null, now() - interval '1 hour 10 minutes'),
  (null, '504d9391-426d-4362-9a47-e1b279164fa8', 'livre', null, now() - interval '47 minutes'),
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'defeito', 'nao_iniciou_recarga', now() - interval '55 minutes'),
  (null, 'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ocupado', null, now() - interval '18 minutes'),
  (null, '43bbd951-8100-4590-94ba-d7e3fed469be', 'defeito', 'nao_iniciou_recarga', now() - interval '12 minutes'),
  (null, '504d9391-426d-4362-9a47-e1b279164fa8', 'livre', null, now() - interval '4 minutes');

commit;

-- Conferência.
select p.nome, p.status_atual, p.confirmacoes, now() - p.status_confirmado_em as ha,
       (select string_agg(c.tipo_plugue || ':' || coalesce(c.status::text, '-'), ' ') from public.conector c
         where c.posto_id = p.id) as conectores,
       (select count(*) from public.report r where r.posto_id = p.id) as relatos
  from public.posto p
 where p.id in ('43bbd951-8100-4590-94ba-d7e3fed469be', '504d9391-426d-4362-9a47-e1b279164fa8',
                'f764eee3-a9b8-4d11-8ab2-0aaa0ccb7ef2', 'ea7774fb-1ba5-4148-afca-2b816b7de299')
 order by p.nome;
