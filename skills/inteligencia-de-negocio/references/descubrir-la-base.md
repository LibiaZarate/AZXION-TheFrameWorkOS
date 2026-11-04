# Descubrir la base antes de medir

La skill no asume ninguna estructura. Cada cliente tiene la suya: el esquema del framework, tablas propias, otro Supabase, Postgres, NocoDB o una hoja. Antes de la primera métrica, el agente averigua qué hay y lo mapea a los conceptos que necesita.

## 1 · Qué hay (Supabase / Postgres)

```sql
-- Esquemas y tablas con su tamaño aproximado
select table_schema, table_name, table_type,
       (select reltuples::bigint from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = t.table_schema and c.relname = t.table_name) as filas_aprox
from information_schema.tables t
where table_schema not in ('pg_catalog','information_schema','auth','storage','realtime',
                           'supabase_functions','extensions','graphql','graphql_public','vault','pgsodium','net','cron')
order by 1, 2;

-- Columnas y tipos de las tablas candidatas
select table_schema, table_name, column_name, data_type
from information_schema.columns
where table_schema = '<esquema>' and table_name in ('<tabla1>','<tabla2>')
order by table_name, ordinal_position;

-- Relaciones (llaves foráneas)
select tc.table_name, kcu.column_name, ccu.table_name as referencia, ccu.column_name as columna_ref
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name
join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = '<esquema>';
```

`filas_aprox = -1` significa que Postgres aún no tiene estadísticas de esa tabla, no que esté vacía: confirmar con `select count(*)`.

Después, 5 filas de muestra de cada tabla candidata (sin mostrar nombres ni teléfonos en la respuesta) para ver qué valores reales trae cada columna: los estados, las fechas, si el monto es texto o número.

Si la base no es SQL (NocoDB, Airtable, Notion, hoja de cálculo), se hace lo mismo con su herramienta: listar tablas, campos y una muestra.

## 2 · Mapear a los conceptos

| Concepto | Qué se busca | Ejemplos de cómo aparece |
|---|---|---|
| Lead / cliente | La tabla de personas | `contacto`, `leads`, `clientes`, `entidad_comercial` |
| Fecha de alta | Cuándo llegó | `created_at`, `creado_en`, `fecha_registro` |
| Canal | De dónde vino | `canal`, `source`, `origen`, `utm_source` |
| Etapa | Dónde está en el embudo | columna `estado`/`stage`, o eventos con etapa |
| Historia de etapas | Cuándo cambió | tabla de eventos/movimientos; si sólo hay estado actual, el embudo es una foto, no una historia |
| Mensajes | Conversación | `mensaje`, `messages`, `chat_history` |
| Objeciones / preguntas | Voz del cliente | eventos, etiquetas, columnas de notas |
| Seguimientos | Toques después de un silencio | eventos, `fup`, `follow_up_at` |
| Pago / venta | Dinero confirmado | `pagos`, `orders`, `ventas`, webhook de la pasarela |
| Calidad | Cobertura medida | `data_quality_observation` o nada |

Se escribe el mapa en `inteligencia/bi/mapa-de-datos.md` (sin datos personales):

```
Lead            → public.leads (id, created_at, source)
Etapa actual    → public.leads.status  · valores: nuevo, contactado, cita, cerrado, perdido
Historia        → no existe · el embudo es foto del momento
Mensajes        → public.chat_messages (lead_id, role, created_at)
Pago            → public.pagos (lead_id, monto, estado = 'aprobado')
No medible      → objeciones, seguimientos
```

Lo que no aparece se declara «no medible» con el dato que faltaría. No se inventa ni se pide una columna nueva sólo para el tablero.

## 3 · Elegir la ruta

- **Es el esquema del framework** (`evento_comercial`, `etapa_comercial_def`…): usar `modelo-bi.sql` tal cual.
- **Es otra estructura**: escribir las mismas vistas `bi_*` (mismos nombres y columnas de salida) sobre las tablas del mapa. Así los tableros y las respuestas no cambian aunque la base sea distinta. Probar cada vista con un `select … limit 5` antes de usarla.
- **No hay permiso para crear vistas**: correr las consultas equivalentes directamente al responder, sin crear nada.

## 4 · Revisar el mapa cuando cambie la base

Si una consulta falla por una columna o tabla que ya no existe, se vuelve al paso 1 y se actualiza el mapa antes de responder.
