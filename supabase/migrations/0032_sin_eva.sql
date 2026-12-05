-- Paso 142: se sacan la copia de EV@ (paso 56) y los avisos de BancoEstado (paso 88), para rehacerlos desde cero.
-- Los datos que ya crearon se quedan: tareas con props.eva, props.material de los ramos y gastos con props.correo
-- siguen siendo datos normales. La propiedad «Curso en EV@» del tipo Ramo también se queda (no estorba).
-- Las funciones «eva» y «correos» se borran en Supabase a mano (Edge Functions), con sus secretos.

-- 1. La tarea programada que llamaba a la función eva dos veces al día.
select cron.unschedule('eva') where exists (select 1 from cron.job where jobname = 'eva');

-- 2. La clave con que la base se presentaba a la función, y la función que la revisaba.
drop function if exists public.eva_clave_ok(text);
delete from vault.secrets where name = 'eva_clave';
