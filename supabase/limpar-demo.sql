-- Rodar logo depois da demonstração (14/12): desfaz o cenário encenado por preparar-demo.sql nos 4 postos reais,
-- para o app público voltar a mostrar só o que a comunidade confirmou. Apaga os check-ins, relatos e alertas
-- desses postos (de qualquer conta) e tudo o que as contas demo@ e demo2@ fizeram em qualquer posto, e zera o
-- status dos postos atingidos e dos seus conectores. Favoritos e carro das contas demo ficam.
-- Fotos dos relatos apagados continuam no bucket fotos-report: apague pelo painel do Supabase, se quiser.

begin;

drop table if exists pg_temp.demo_posto, pg_temp.demo_usuario;
create temp table demo_posto (id uuid primary key);
insert into demo_posto values
  ('6342b7d3-d3b7-4bc2-88f5-382b74961363'),  -- Audi Center Aracaju
  ('f5e4f95f-da06-499b-8163-4cd1fca4708c'),  -- BR Super Carga - Pisolar Tancredo Neves
  ('771c03a0-83f5-4de7-9239-ddd3a294a62c'),  -- Posto Petrobras Estancia - Corredor Verde Neoenergia
  ('a909b136-3dfe-4b94-8954-dc35b4c0fa7b');  -- BR Super Carga - RioMar Shopping

create temp table demo_usuario as
  select id from public.usuario where email in ('demo@mapere.dev', 'demo2@mapere.dev');

-- Postos em que as contas demo fizeram check-in fora dos 4 (ensaios): também perdem o status.
insert into demo_posto
select distinct c.posto_id from public.checkin c where c.usuario_id in (select id from demo_usuario)
on conflict do nothing;

delete from public.alerta
 where posto_id in (select id from demo_posto) or usuario_id in (select id from demo_usuario);
delete from public.report
 where posto_id in (select id from demo_posto) or usuario_id in (select id from demo_usuario);
delete from public.checkin
 where posto_id in (select id from demo_posto) or usuario_id in (select id from demo_usuario);

update public.posto
   set status_atual = null, status_confirmado_em = null, confirmacoes = 0
 where id in (select id from demo_posto);
update public.conector
   set status = null
 where posto_id in (select id from demo_posto);

commit;

-- Conferência: tudo zerado nos postos atingidos.
select p.nome, p.status_atual, p.confirmacoes,
       (select string_agg(c.tipo_plugue || ':' || coalesce(c.status::text, '-'), ' ') from public.conector c
         where c.posto_id = p.id) as conectores,
       (select count(*) from public.report r where r.posto_id = p.id) as relatos,
       (select count(*) from public.checkin c where c.posto_id = p.id) as checkins
  from public.posto p
 where p.id in (select id from demo_posto)
 order by p.nome;
