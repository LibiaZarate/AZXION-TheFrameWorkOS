# Los tableros

Inspirados en los proyectos de Tableau más comunes (ventas, clientes, RR. HH.): primero los KPI en tarjetas, después la tendencia y al final el desglose por dimensión con filtros. Aquí se adapta a un negocio que vende por conversaciones.

Todos leen de las vistas `bi_*` (`modelo-bi.sql`). Ninguno lee tablas crudas.

## 1 · Tablero ejecutivo (el dueño, una vez por semana)

| Zona | Visual | Vista |
|---|---|---|
| Tarjetas KPI | Leads con actividad · objeciones · seguimientos · pagos confirmados · ingreso confirmado, cada una con su delta contra la semana anterior y el promedio de 4 semanas | `bi_kpi_semana` |
| Embudo | Barras horizontales por etapa con la conversión entre tramos | `bi_embudo` |
| Tendencia | Línea semanal de leads con actividad y pagos | `bi_kpi_semana` |
| Calidad | Semáforo por canal; si es 🔴, tapa el tablero con el aviso | `bi_calidad` |

## 2 · Voz del cliente

| Visual | Vista |
|---|---|
| Barras de objeciones por categoría (personas únicas, no menciones) | `bi_voz_del_cliente` |
| Mapa de calor categoría × etapa en que aparece | `bi_voz_del_cliente` |
| Preguntas sin responder por categoría | `bi_voz_del_cliente` |

## 3 · Operación y seguimiento

| Visual | Vista |
|---|---|
| Mensajes entrantes vs. salientes por día y canal | `bi_fct_mensaje_dia` |
| Tasa de respuesta en 48 h por número de FUP | `bi_seguimiento_efectividad` |
| Recursos enviados por tipo | `bi_fct_evento` |

## 4 · Cohortes

Matriz de semana de alta × etapa con el % que llegó a cada etapa (`bi_cohorte`). Dice si los leads nuevos avanzan mejor o peor que los anteriores, sin que el volumen lo distorsione.

## Herramientas

| Opción | Cuándo | Cómo se conecta |
|---|---|---|
| Tableau / Tableau Public | El dueño ya lo usa o quiere el estándar | Conector PostgreSQL al pooler de Supabase con un usuario de **solo lectura** limitado a las vistas `bi_*`. Tableau Public no admite bases vivas: exportar CSV de las vistas |
| Looker Studio | Gratis y compartible | Conector PostgreSQL con el mismo usuario |
| Metabase | Autohospedado, preguntas en SQL | Igual |
| Página HTML | Sin herramienta externa | El agente consulta las vistas y genera la página |

Usuario de solo lectura (con aprobación del dueño; la contraseña se guarda fuera del repo):

```sql
create role bi_lector login password '<fuera del repo>';
grant usage on schema "<db_schema>" to bi_lector;
grant select on all tables in schema "<db_schema>" to bi_lector;  -- después, revocar las tablas crudas
revoke select on contacto, mensaje, conversacion, identidad_canal from bi_lector;
```

Ojo: `bi_lead_mensaje` lee `contacto` y `mensaje`. Con las vistas de Postgres el permiso se evalúa con el dueño de la vista, así que el lector ve el resultado agregado sin acceso a las tablas crudas.

## Reglas de diseño

- Personas únicas antes que menciones.
- Cada porcentaje muestra su n («38 % · 12 de 31»). Con menos de 20 en la base, se pinta gris y dice «señal».
- Pagos: sólo confirmados por `revenue_source` en la cifra principal; los declarados en chat van aparte y rotulados.
- Sin nombres ni teléfonos: `lead_corto`.
- Un color de acento; el rojo se reserva para la calidad del dato.
