-- Los vínculos y las dudas de la galería: solo el dueño del servidor (usuario 1), sobre sus propios nodos.
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ declare mio uuid; begin
  select id into mio from nodos where owner_id = auth.uid() limit 1;
  assert mio is not null, 'hay un nodo de prueba';
  insert into galeria_vinculos (nodo_id, clase, immich_id) values (mio, 'persona', 'p1') on conflict do nothing;
  insert into galeria_preguntas (clase, immich_id, texto) values ('persona', 'p2', '¿Quién es?') on conflict do nothing;
  begin insert into galeria_vinculos (nodo_id, clase, immich_id) values (mio, 'album', 'x'); raise exception 'entró otra clase';
  exception when check_violation then null; end;
end $$;
set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin
  assert (select count(*) from galeria_vinculos) = 0 and (select count(*) from galeria_preguntas) = 0, 'una IA conectada no las ve';
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  assert (select count(*) from galeria_vinculos) = 0, 'otra cuenta no las ve';
  begin insert into galeria_preguntas (clase, immich_id, texto) values ('lugar', 'x', 'y'); raise exception 'otra cuenta anotó';
  exception when insufficient_privilege then null; end;
end $$;
