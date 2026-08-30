-- ============================================================
-- AIOS · ESQUEMA BASE — común a cualquier sistema operativo
-- Un proyecto de Supabase por negocio. Nunca dos en la misma base.
-- ============================================================

create extension if not exists "pgcrypto";

-- ── Enums: el estándar de curación. Texto libre = basura en INTELIGENCIA ──
do $$ begin
  create type canal_t as enum ('whatsapp','instagram','facebook','web','telefono','presencial','otro');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_embudo_t as enum (
    'lead','respondio','intencion_calificada','agendada','confirmada','asistida',
    'no_show','reagendada','perdida','derivada'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type actor_t as enum ('contacto','agente','humano','sistema');
exception when duplicate_object then null; end $$;

-- ── CONTACTO: la identidad es el teléfono, no el nombre ──
create table if not exists contacto (
  id            uuid primary key default gen_random_uuid(),
  telefono      text not null unique,
  nombre        text,
  canal_origen  canal_t not null default 'whatsapp',
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- ── CONVERSACIÓN: el hilo. La memoria del agente vive aquí ──
create table if not exists conversacion (
  id            uuid primary key default gen_random_uuid(),
  contacto_id   uuid not null references contacto(id) on delete cascade,
  canal         canal_t not null default 'whatsapp',
  abierta       boolean not null default true,
  resumen       text,                    -- memoria destilada, no el hilo completo
  creado_en     timestamptz not null default now(),
  cerrada_en    timestamptz
);
create index if not exists ix_conversacion_contacto on conversacion(contacto_id);
create index if not exists ix_conversacion_abierta  on conversacion(abierta) where abierta;

create table if not exists mensaje (
  id              uuid primary key default gen_random_uuid(),
  conversacion_id uuid not null references conversacion(id) on delete cascade,
  actor           actor_t not null,
  cuerpo          text not null,
  enviado_en      timestamptz not null default now(),
  meta            jsonb not null default '{}'::jsonb
);
create index if not exists ix_mensaje_conv on mensaje(conversacion_id, enviado_en desc);

-- ── EVENTO DE EMBUDO: append-only. La fuente de verdad de la medición ──
-- Nunca se hace UPDATE de un estado: se inserta el evento nuevo.
-- El estado actual es el último evento. Así el embudo es auditable y reconstruible.
create table if not exists evento_embudo (
  id            uuid primary key default gen_random_uuid(),
  contacto_id   uuid not null references contacto(id) on delete cascade,
  estado        estado_embudo_t not null,
  causa         text,                    -- obligatoria en no_show y perdida (ver trigger)
  referencia_id uuid,                    -- la cita/episodio que lo originó
  ocurrido_en   timestamptz not null default now(),
  meta          jsonb not null default '{}'::jsonb
);
create index if not exists ix_evento_contacto on evento_embudo(contacto_id, ocurrido_en desc);
create index if not exists ix_evento_estado   on evento_embudo(estado, ocurrido_en desc);

-- Regla dura: un estado terminal sin causa no explica nada.
create or replace function exigir_causa() returns trigger
language plpgsql as $$
begin
  if new.estado in ('no_show','perdida') and coalesce(btrim(new.causa),'') = '' then
    raise exception 'estado % exige causa: sin ella el embudo no explica nada', new.estado;
  end if;
  return new;
end $$;

drop trigger if exists tg_exigir_causa on evento_embudo;
create trigger tg_exigir_causa before insert on evento_embudo
  for each row execute function exigir_causa();

-- ── HANDOFF: cada derivación queda registrada. Es el escudo, y se audita ──
create table if not exists handoff (
  id              uuid primary key default gen_random_uuid(),
  conversacion_id uuid not null references conversacion(id) on delete cascade,
  motivo          text not null,
  destino         text not null,
  urgente         boolean not null default false,
  atendido_en     timestamptz,
  creado_en       timestamptz not null default now()
);
create index if not exists ix_handoff_pendiente on handoff(urgente, creado_en desc)
  where atendido_en is null;

-- ============================================================
-- RLS · falla cerrada. Tabla sin política = tabla que no se lee.
-- ============================================================
alter table contacto      enable row level security;
alter table conversacion  enable row level security;
alter table mensaje       enable row level security;
alter table evento_embudo enable row level security;
alter table handoff       enable row level security;

-- Sin políticas permisivas por defecto: el runtime usa un rol de servicio
-- con permisos mínimos, definido por instancia. El cliente anónimo NO lee nada.
