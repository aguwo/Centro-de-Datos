-- Paso 339: lo «subido» solo lo crea el dueño desde la web; el servidor (sesión de enlace) solo lo que deja una sesión.
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  begin insert into adjuntos (origen, nombre, tamano) values ('subido', 'a.txt', 1); raise exception 'una sesión de enlace subió';
  exception when insufficient_privilege then null; end;
  insert into adjuntos (origen, sesion, nombre, tamano) values ('sesion', 'web.prueba', 'foto.png', 1);
end $$;
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  insert into adjuntos (origen, nombre, tamano) values ('subido', 'a.txt', 1);
  begin insert into adjuntos (origen, nombre, tamano) values ('subido', '../a', 1); raise exception 'entró una ruta';
  exception when check_violation then null; end;
  begin update adjuntos set nombre = 'b.txt'; raise exception 'se cambió un archivo';
  exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '{"client_id":"una-ia"}';
do $$ begin
  assert (select count(*) from adjuntos) = 0, 'una IA conectada no los ve';
end $$;
reset request.jwt.claims;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from adjuntos) = 0, 'otra cuenta no los ve';
end $$;
-- El candado principal: a «subidos/» solo se sube desde la web.
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"amr":[{"method":"otp"}]}';
do $$ begin
  begin insert into storage.objects (bucket_id, name) values ('adjuntos', '11111111-1111-1111-1111-111111111111/subidos/x'); raise exception 'una sesión de enlace subió un archivo';
  exception when insufficient_privilege then null; end;
  insert into storage.objects (bucket_id, name) values ('adjuntos', '11111111-1111-1111-1111-111111111111/sesion/x');
end $$;
set request.jwt.claims = '{"amr":[{"method":"oauth"}]}';
do $$ begin
  insert into storage.objects (bucket_id, name) values ('adjuntos', '11111111-1111-1111-1111-111111111111/subidos/y');
end $$;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'adjuntos') = 0, 'otra cuenta no los lee';
end $$;
reset request.jwt.claims;
reset role;
delete from storage.objects where bucket_id = 'adjuntos';
delete from adjuntos;
