create schema chat_privado;
revoke all on schema chat_privado from public, anon, authenticated;

create table chat_privado.intentos (
  sesion uuid not null,
  peticion uuid not null,
  registrada timestamptz not null,
  primary key (sesion, peticion)
);

alter table chat_privado.intentos enable row level security;
revoke all on chat_privado.intentos from public, anon, authenticated, service_role;

create function public.reservar_consulta_chat(p_sesion uuid, p_peticion uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ahora timestamptz;
  limite_minuto timestamptz;
  total_dia integer;
  total_minuto integer;
  sesion_minuto integer;
  sesion_total integer;
  primera_del_dia timestamptz;
  primera_del_minuto timestamptz;
  primera_de_la_sesion timestamptz;
  siguiente timestamptz;
begin
  -- El bloqueo serializa la revisión e inserción entre instancias de la función Edge.
  perform pg_catalog.pg_advisory_xact_lock(20261202, 1);
  ahora := pg_catalog.clock_timestamp();
  limite_minuto := ahora - interval '1 minute';

  delete from chat_privado.intentos where registrada <= ahora - interval '24 hours';

  if exists (select 1 from chat_privado.intentos where sesion = p_sesion and peticion = p_peticion) then
    return jsonb_build_object('estado', 'duplicada');
  end if;

  select count(*), count(*) filter (where registrada > limite_minuto),
         count(*) filter (where sesion = p_sesion and registrada > limite_minuto),
         count(*) filter (where sesion = p_sesion),
         min(registrada), min(registrada) filter (where registrada > limite_minuto),
         min(registrada) filter (where sesion = p_sesion and registrada > limite_minuto)
    into total_dia, total_minuto, sesion_minuto, sesion_total,
         primera_del_dia, primera_del_minuto, primera_de_la_sesion
    from chat_privado.intentos;

  siguiente := greatest(
    case when total_dia >= 40 then primera_del_dia + interval '24 hours' end,
    case when total_minuto >= 6 then primera_del_minuto + interval '1 minute' end,
    case when sesion_minuto >= 3 then primera_de_la_sesion + interval '1 minute' end
  );
  if siguiente is not null then
    return jsonb_build_object('estado', 'limitada', 'reintentarEn',
      greatest(1, ceil(extract(epoch from siguiente - ahora))::integer));
  end if;
  if sesion_total >= 12 then
    return jsonb_build_object('estado', 'sesion_agotada');
  end if;

  insert into chat_privado.intentos (sesion, peticion, registrada)
    values (p_sesion, p_peticion, ahora);
  return jsonb_build_object('estado', 'permitida');
end;
$$;

revoke all on function public.reservar_consulta_chat(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reservar_consulta_chat(uuid, uuid) to service_role;
