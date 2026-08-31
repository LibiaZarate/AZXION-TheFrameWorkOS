-- ============================================================
-- AIOS · NÚCLEO COMERCIAL ADAPTATIVO
-- Se aplica después de 00-base.sql y antes de un vertical.
-- Las etapas se configuran por instancia; no se fijan al modelo clínico.
-- ============================================================

-- Una persona u organización puede aparecer mediante varias identidades.
create table if not exists entidad_comercial (
  id              uuid primary key default gen_random_uuid(),
  tipo            text not null check (tipo in ('persona','organizacion')),
  nombre           text,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

create table if not exists identidad_canal (
  id                uuid primary key default gen_random_uuid(),
  entidad_id         uuid not null references entidad_comercial(id) on delete cascade,
  canal              text not null,
  identificador      text not null,
  confirmada         boolean not null default false,
  fuente_sistema     text not null,
  creado_en          timestamptz not null default now(),
  unique (canal, identificador, fuente_sistema)
);
create index if not exists ix_identidad_entidad on identidad_canal(entidad_id);

-- Marketing y atribución. Un touchpoint puede existir antes de conocer la identidad.
create table if not exists touchpoint (
  id                uuid primary key default gen_random_uuid(),
  entidad_id         uuid references entidad_comercial(id) on delete set null,
  canal              text not null,
  fuente             text,
  campana            text,
  conjunto           text,
  anuncio            text,
  creativo           text,
  contenido          text,
  external_click_id  text,
  ocurrido_en        timestamptz not null default now(),
  meta               jsonb not null default '{}'::jsonb
);
create index if not exists ix_touchpoint_entidad on touchpoint(entidad_id, ocurrido_en desc);
create index if not exists ix_touchpoint_click on touchpoint(external_click_id)
  where external_click_id is not null;

-- El catálogo permite que cada instancia defina su proceso sin migrar enums.
create table if not exists etapa_comercial_def (
  codigo            text primary key,
  nombre            text not null,
  orden             integer not null,
  terminal          boolean not null default false,
  evidencia_requerida text,
  activa            boolean not null default true,
  unique (orden)
);

create table if not exists oportunidad (
  id                uuid primary key default gen_random_uuid(),
  entidad_id         uuid not null references entidad_comercial(id) on delete restrict,
  oferta_codigo      text,
  moneda             text not null default 'MXN',
  valor_estimado     numeric(14,2),
  probabilidad       numeric(5,4) check (probabilidad between 0 and 1),
  responsable        text,
  siguiente_paso     text,
  siguiente_paso_en  timestamptz,
  creada_en          timestamptz not null default now(),
  actualizada_en     timestamptz not null default now()
);
create index if not exists ix_oportunidad_responsable on oportunidad(responsable, siguiente_paso_en);

-- Fuente histórica universal: no se actualiza; el estado actual se proyecta.
create table if not exists evento_comercial (
  id                uuid primary key default gen_random_uuid(),
  oportunidad_id    uuid not null references oportunidad(id) on delete cascade,
  tipo_evento       text not null,
  etapa_codigo      text references etapa_comercial_def(codigo),
  actor_tipo        text check (actor_tipo in ('contacto','agente','humano','sistema')),
  actor_id          text,
  fuente_sistema    text not null,
  fuente_evento_id  text not null,
  evidencia_ref     text,
  regla_version     text,
  ocurrido_en       timestamptz not null,
  registrado_en     timestamptz not null default now(),
  meta              jsonb not null default '{}'::jsonb,
  unique (fuente_sistema, fuente_evento_id)
);
create index if not exists ix_evento_comercial_opp on evento_comercial(oportunidad_id, ocurrido_en desc);
create index if not exists ix_evento_comercial_tipo on evento_comercial(tipo_evento, ocurrido_en desc);

create table if not exists actividad_comercial (
  id                uuid primary key default gen_random_uuid(),
  oportunidad_id    uuid not null references oportunidad(id) on delete cascade,
  tipo              text not null,
  estado            text not null check (estado in ('pendiente','completada','cancelada','fallida')),
  responsable       text,
  vence_en          timestamptz,
  completada_en     timestamptz,
  regla_version     text,
  creado_en         timestamptz not null default now(),
  meta              jsonb not null default '{}'::jsonb
);
create index if not exists ix_actividad_pendiente on actividad_comercial(vence_en)
  where estado = 'pendiente';

-- Recomendaciones y aprobaciones: la IA no se confunde con autoridad.
create table if not exists decision_comercial (
  id                uuid primary key default gen_random_uuid(),
  oportunidad_id    uuid references oportunidad(id) on delete cascade,
  tipo              text not null,
  recomendacion     text not null,
  evidencia         jsonb not null default '[]'::jsonb,
  calidad_evidencia jsonb not null default '{}'::jsonb,
  nivel_autoridad   text not null check (nivel_autoridad in ('automatico','asistido','aprobacion','humano')),
  estado            text not null default 'propuesta' check (estado in ('propuesta','aprobada','rechazada','ejecutada','revertida')),
  aprobada_por      text,
  aprobada_en       timestamptz,
  creada_en         timestamptz not null default now()
);

-- Calidad del dato es una dimensión observable, no una nota escondida.
create table if not exists data_quality_observation (
  id                uuid primary key default gen_random_uuid(),
  fuente_sistema    text not null,
  dimension         text not null check (dimension in ('coverage','completeness','consistency','freshness','uniqueness','lineage')),
  score             numeric(5,4) check (score between 0 and 1),
  detalle           text,
  medido_en         timestamptz not null default now(),
  meta              jsonb not null default '{}'::jsonb
);

-- El comentario no basta: se impide modificar/borrar el ledger desde roles normales.
create or replace function evento_comercial_inmutable() returns trigger
language plpgsql as $$
begin
  raise exception 'evento_comercial es append-only; inserta un evento compensatorio';
end $$;

drop trigger if exists tg_evento_comercial_inmutable on evento_comercial;
create trigger tg_evento_comercial_inmutable
  before update or delete on evento_comercial
  for each row execute function evento_comercial_inmutable();

alter table entidad_comercial        enable row level security;
alter table identidad_canal          enable row level security;
alter table touchpoint                enable row level security;
alter table etapa_comercial_def       enable row level security;
alter table oportunidad               enable row level security;
alter table evento_comercial          enable row level security;
alter table actividad_comercial       enable row level security;
alter table decision_comercial        enable row level security;
alter table data_quality_observation  enable row level security;

-- Las políticas y roles se crean por instancia con privilegio mínimo.
