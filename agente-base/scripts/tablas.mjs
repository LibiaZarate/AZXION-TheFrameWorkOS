// npm run tablas · Imprime las tablas que necesita este negocio, sacadas de ficha.yaml (Postgres / Supabase).
import { cargarNegocio } from '../motor/cargar.js'

const n = cargarNegocio()
const cols = n.ficha.campos.flatMap((c) => c.tipo === 'entero' || (c.tipo === 'catalogo' && ['piezas', 'total'].includes(c.id)) ? [[c.columna, 'integer']] : c.tipo === 'fecha' ? [[c.columna, 'text'], [`${c.columna}_iso`, 'date']] : [[c.columna, 'text']])
const fijas = [['segmento', 'text'], ['estatus_agente', 'text'], ['agente_pasos', "text not null default ''"], ['bot_pausado', 'boolean not null default false'], ['entregado_at', 'text'], ['cerrado_at', 'text'], ['ultimo_seguimiento_at', 'text']]
const usadas = new Set(fijas.map(([c]) => c).concat(['id', 'telefono', 'creado_at']))
for (const [c] of cols) if (usadas.has(c)) { console.error(`✗ La columna «${c}» de ficha.yaml choca con una del sistema.`); process.exit(1) }
console.log(`-- ${n.negocio.nombre} · tablas del agente (generadas, no editar a mano)
create table if not exists leads (
  id bigint generated always as identity primary key,
  telefono text not null unique,
${[...cols, ...fijas].map(([c, t]) => `  ${c} ${t},`).join('\n')}
  creado_at timestamptz not null default now()
);
create table if not exists mensajes (
  id bigint generated always as identity primary key,
  lead_id bigint not null references leads(id) on delete cascade,
  mensaje_id text unique,          -- el id de WhatsApp: evita contestar dos veces lo mismo
  emisor text not null check (emisor in ('lead', 'agente', 'persona_del_equipo')),
  texto text not null,
  ts timestamptz not null default now()
);
create index if not exists mensajes_por_lead on mensajes (lead_id, ts);
-- Cerradas por omisión: solo entra el servidor.
alter table leads enable row level security;
alter table mensajes enable row level security;`)
