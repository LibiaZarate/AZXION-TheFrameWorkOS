-- ============================================================
-- AIOS · VERTICAL CLÍNICAS — se aplica DESPUÉS de 00-base.sql
-- Quien escribe no es el paciente. Ese es todo el diseño.
-- ============================================================

do $$ begin
  create type tipo_cita_t as enum ('primera_vez','seguimiento','virtual','urgencia');
exception when duplicate_object then null; end $$;

do $$ begin
  create type triage_t as enum ('bandera_roja','primera_vez','seguimiento','administrativo','duda_clinica');
exception when duplicate_object then null; end $$;

-- ── SEDE ──
create table if not exists sede (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null,
  activa  boolean not null default true
);

-- ── REFERIDOR: entidad de primera clase. Es el canal #1 y nadie lo mide ──
create table if not exists referidor (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  telefono          text unique,
  especialidad      text,
  ultimo_loop_en    timestamptz,   -- cuándo se le agradeció por última vez
  creado_en         timestamptz not null default now()
);

-- ── TUTOR: hereda de contacto. El teléfono es la identidad ──
create table if not exists tutor (
  id           uuid primary key default gen_random_uuid(),
  contacto_id  uuid not null unique references contacto(id) on delete cascade,
  parentesco   text
);

-- ── PACIENTE: el menor. n por tutor. Aquí se rompen los bots genéricos ──
create table if not exists paciente (
  id                uuid primary key default gen_random_uuid(),
  tutor_id          uuid not null references tutor(id) on delete cascade,
  nombre            text not null,
  fecha_nacimiento  date,
  referido_por      uuid references referidor(id),   -- se captura SIEMPRE en el intake
  creado_en         timestamptz not null default now()
);
create index if not exists ix_paciente_tutor    on paciente(tutor_id);
create index if not exists ix_paciente_referido on paciente(referido_por) where referido_por is not null;

-- ── EPISODIO: el motivo, en palabras del tutor. Nunca interpretado ──
create table if not exists episodio (
  id           uuid primary key default gen_random_uuid(),
  paciente_id  uuid not null references paciente(id) on delete cascade,
  motivo_textual text not null,          -- literal del tutor · el agente NO lo reescribe
  triage       triage_t,
  abierto_en   timestamptz not null default now(),
  cerrado_en   timestamptz
);
create index if not exists ix_episodio_abierto on episodio(paciente_id) where cerrado_en is null;

-- ── CITA ──
create table if not exists cita (
  id            uuid primary key default gen_random_uuid(),
  episodio_id   uuid not null references episodio(id) on delete cascade,
  sede_id       uuid references sede(id),
  tipo          tipo_cita_t not null,
  inicia_en     timestamptz not null,
  duracion_min  int not null default 30,
  estado        estado_embudo_t not null default 'agendada',
  confirmada_en timestamptz,
  calendar_event_id text,                -- el agente es el ÚNICO escritor del calendario
  creado_en     timestamptz not null default now()
);
create index if not exists ix_cita_dia on cita(inicia_en);

-- ── La métrica norte: varianza de agenda ──
-- No es un KPI de leads. Es la dispersión de pacientes atendidos por día.
create or replace view v_carga_diaria as
  select date_trunc('day', inicia_en)::date as dia,
         count(*) filter (where estado = 'asistida') as asistidas,
         count(*) filter (where estado = 'no_show')  as no_shows,
         count(*) as agendadas
  from cita group by 1 order by 1 desc;

create or replace view v_varianza_agenda as
  select round(avg(asistidas), 2)    as promedio_dia,
         round(stddev(asistidas), 2) as desviacion,      -- ← lo que hay que aplanar
         min(asistidas) as peor_dia,
         max(asistidas) as mejor_dia
  from v_carga_diaria
  where dia >= current_date - interval '30 days';

alter table sede      enable row level security;
alter table referidor enable row level security;
alter table tutor     enable row level security;
alter table paciente  enable row level security;
alter table episodio  enable row level security;
alter table cita      enable row level security;

-- 🔴 LFPDPPP · pacientes menores de edad.
-- Ninguna política permisiva por defecto. `paciente` y `episodio` solo son
-- legibles por el rol de servicio del runtime. Jamás desde el cliente anónimo.
