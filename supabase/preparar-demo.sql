-- Cenário da demonstração (14/12). Rodar logo antes de apresentar: os horários são relativos a now().
-- Usa 4 postos reais do Open Charge Map (os fictícios saíram do banco em 12/12). Status, check-ins e relatos daqui
-- são encenados e o app é público: rode supabase/limpar-demo.sql logo depois da demo, para não deixar um defeito
-- inventado num carregador de verdade (os relatos aparecem no detalhe do posto por 120 dias).
-- Pode rodar quantas vezes quiser: apaga todos os check-ins e relatos destes 4 postos (inclusive os dos ensaios,
-- de qualquer conta) e os alertas das contas demo@ e demo2@, e recria.
--
-- Postos:
--   Audi Center Aracaju (Jardins)                       com defeito: um CCS2 com defeito e o outro sem
--                                                       informação, 3 relatos "Não iniciou a recarga" (o último
--                                                       com foto, se ela estiver no bucket)
--   BR Super Carga - Pisolar Tancredo Neves (Jardins)   livre, 2 confirmações: a alternativa compatível, a 1 km
--   Posto Petrobras Estancia - Corredor Verde Neoenergia ocupado
--   BR Super Carga - RioMar Shopping (Coroa do Meio)    sem informação: é nele que se faz o relato com foto da demo
-- Contas demo@ e demo2@: BYD Dolphin (CCS2 e Tipo 2), favoritos Audi Center e Pisolar com sino e Estância sem sino.
-- Roteiro: demo@ faz o check-in "Livre" no Audi Center e demo2@ recebe o alerta.
--
-- Foto do relato: suba a imagem em fotos-report/demo/carregador-defeito.jpg antes de rodar.
-- Sem ela, o relato sai sem foto.

begin;

-- 1. Limpa os 4 postos (check-ins e relatos de qualquer conta) e os alertas das contas demo.
delete from public.alerta
 where usuario_id in (select id from public.usuario where email in ('demo@mapere.dev', 'demo2@mapere.dev'));
delete from public.report
 where posto_id in ('6342b7d3-d3b7-4bc2-88f5-382b74961363', 'f5e4f95f-da06-499b-8163-4cd1fca4708c',
                    '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'a909b136-3dfe-4b94-8954-dc35b4c0fa7b');
delete from public.checkin
 where posto_id in ('6342b7d3-d3b7-4bc2-88f5-382b74961363', 'f5e4f95f-da06-499b-8163-4cd1fca4708c',
                    '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'a909b136-3dfe-4b94-8954-dc35b4c0fa7b');

-- 2. Postos sem status: o gatilho aplicar_checkin recalcula tudo a partir dos check-ins abaixo.
update public.posto
   set status_atual = null, status_confirmado_em = null, confirmacoes = 0
 where id in ('6342b7d3-d3b7-4bc2-88f5-382b74961363', 'f5e4f95f-da06-499b-8163-4cd1fca4708c',
              '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'a909b136-3dfe-4b94-8954-dc35b4c0fa7b');

-- 3. Conectores: o primeiro CCS2 do Audi Center com defeito e o outro sem informação; os do Pisolar livres.
update public.conector
   set status = null
 where posto_id in ('6342b7d3-d3b7-4bc2-88f5-382b74961363', 'f5e4f95f-da06-499b-8163-4cd1fca4708c',
                    '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'a909b136-3dfe-4b94-8954-dc35b4c0fa7b');
update public.conector
   set status = 'defeito'
 where id = (select id from public.conector
              where posto_id = '6342b7d3-d3b7-4bc2-88f5-382b74961363' and tipo_plugue = 'ccs2'
              order by criado_em, id limit 1);
update public.conector
   set status = 'livre'
 where posto_id = 'f5e4f95f-da06-499b-8163-4cd1fca4708c';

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
    ('6342b7d3-d3b7-4bc2-88f5-382b74961363'::uuid, true),   -- Audi Center Aracaju
    ('f5e4f95f-da06-499b-8163-4cd1fca4708c'::uuid, true),   -- BR Super Carga - Pisolar Tancredo Neves
    ('771c03a0-83f5-4de7-9239-ddd3a294a62c'::uuid, false)   -- Posto Petrobras Estancia
  ) f(posto_id, alerta)
 where u.email in ('demo@mapere.dev', 'demo2@mapere.dev');

-- 5. Relatos do Audi Center (sem autor), cada um logo antes do seu check-in de defeito ("com relato").
insert into public.report (usuario_id, posto_id, motivo, descricao, foto_path, criado_em) values
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'nao_iniciou_recarga',
   'O CCS2 da esquerda encaixa, a tela pede para aguardar e a recarga não começa.', null,
   now() - interval '2 hours 1 minute'),
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'nao_iniciou_recarga',
   'Tentei duas vezes no mesmo carregador e nada. O outro eu não testei.', null, now() - interval '56 minutes'),
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'nao_iniciou_recarga',
   'Erro de comunicação no CCS2, foto da tela abaixo.',
   (select name from storage.objects where bucket_id = 'fotos-report' and name = 'demo/carregador-defeito.jpg'),
   now() - interval '13 minutes');

-- 6. Check-ins sem autor, em ordem: o gatilho atualiza o posto e gera os alertas dos sinos.
insert into public.checkin (usuario_id, posto_id, status, motivo, criado_em) values
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'defeito', 'nao_iniciou_recarga', now() - interval '2 hours'),
  (null, '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'ocupado', null, now() - interval '1 hour 10 minutes'),
  (null, 'f5e4f95f-da06-499b-8163-4cd1fca4708c', 'livre', null, now() - interval '47 minutes'),
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'defeito', 'nao_iniciou_recarga', now() - interval '55 minutes'),
  (null, '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'ocupado', null, now() - interval '18 minutes'),
  (null, '6342b7d3-d3b7-4bc2-88f5-382b74961363', 'defeito', 'nao_iniciou_recarga', now() - interval '12 minutes'),
  (null, 'f5e4f95f-da06-499b-8163-4cd1fca4708c', 'livre', null, now() - interval '4 minutes');

commit;

-- Conferência.
select p.nome, p.status_atual, p.confirmacoes, now() - p.status_confirmado_em as ha,
       (select string_agg(c.tipo_plugue || ':' || coalesce(c.status::text, '-'), ' ') from public.conector c
         where c.posto_id = p.id) as conectores,
       (select count(*) from public.report r where r.posto_id = p.id) as relatos
  from public.posto p
 where p.id in ('6342b7d3-d3b7-4bc2-88f5-382b74961363', 'f5e4f95f-da06-499b-8163-4cd1fca4708c',
                '771c03a0-83f5-4de7-9239-ddd3a294a62c', 'a909b136-3dfe-4b94-8954-dc35b4c0fa7b')
 order by p.nome;
