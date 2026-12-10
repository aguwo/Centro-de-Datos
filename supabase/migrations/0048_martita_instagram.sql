-- Paso 270: Instagram como puerta de Martita (función «instagram»). Solo suma el canal al buzón.
-- (Se puede pegar dos veces sin error.)
alter table public.martita_mensajes drop constraint if exists martita_mensajes_canal_check;
alter table public.martita_mensajes add constraint martita_mensajes_canal_check
  check (canal in ('web', 'consola', 'whatsapp', 'instagram', 'voz', 'robot', 'timer', 'sistema'));
