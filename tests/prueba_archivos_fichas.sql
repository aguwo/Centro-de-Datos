-- Paso 354: cada cuenta ve solo sus fichas; una IA conectada las lee, pero no las escribe.
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  insert into archivos_fichas (id, nodo_id, nombre, tamano, subido) values ('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid(), 'guía.pdf', 10, now());
  insert into archivos_fichas (id, nodo_id, nombre, tamano, subido) values ('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid(), 'guía 2.pdf', 10, now())
    on conflict (id) do update set nombre = excluded.nombre, nodo_id = excluded.nodo_id;
  assert (select nombre from archivos_fichas) = 'guía 2.pdf', 'se puede poner al día';
  begin insert into archivos_fichas (id, owner_id, nodo_id, nombre, tamano, subido) values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', gen_random_uuid(), 'x', 1, now());
    raise exception 'escribió a nombre de otra cuenta';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ declare n int; begin
  assert (select count(*) from archivos_fichas) = 1, 'la IA de la cuenta las ve';
  begin insert into archivos_fichas (id, nodo_id, nombre, tamano, subido) values (gen_random_uuid(), gen_random_uuid(), 'x', 1, now()); raise exception 'una IA escribió';
  exception when insufficient_privilege then null; end;
  update archivos_fichas set nombre = 'x'; get diagnostics n = row_count; assert n = 0, 'una IA cambió';
  delete from archivos_fichas; get diagnostics n = row_count; assert n = 0, 'una IA borró';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ declare n int; begin
  assert (select count(*) from archivos_fichas) = 0, 'otra cuenta no las ve';
  delete from archivos_fichas; get diagnostics n = row_count; assert n = 0, 'otra cuenta borró';
  begin insert into archivos_fichas (id, nodo_id, nombre, tamano, subido) values ('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid(), 'pisada', 1, now())
      on conflict (id) do update set nombre = excluded.nombre;
    raise exception 'otra cuenta pisó una ficha';
  exception when insufficient_privilege then null; end;
end $$;
reset request.jwt.claims;
reset role;
delete from archivos_fichas;
