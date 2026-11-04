# Contestar las preguntas del dueño con datos reales

Toda respuesta sale de una consulta, no de la memoria del chat. Formato de salida: **respuesta directa en una frase → el dato (n/N, periodo) → la evidencia (2 o 3 casos con cita) → lo que falta medir → una decisión sugerida, si aplica.**

Antes de contestar, revisa la cobertura más reciente en `data_quality_observation`. Si el último lote no está `aprobado`, dilo primero.

Todas las consultas empiezan con `set search_path to "<db_schema>";`.

## «¿Cómo está el pipeline?» · leads por etapa actual

```sql
with ult_etapa as (
  select distinct on (ev.subject_id) ev.subject_id as lead_id, ev.etapa_codigo, ev.ocurrido_en
  from evento_comercial ev
  where ev.subject_type = 'entidad' and ev.etapa_codigo is not null
    and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
  order by ev.subject_id, ev.ocurrido_en desc
), cerrados as (
  select distinct ev.subject_id as lead_id
  from evento_comercial ev
  where ev.tipo_evento in ('perdida', 'no_es_lead')
    and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
)
select d.orden, d.nombre, count(u.lead_id) as leads,
       count(u.lead_id) filter (where u.ocurrido_en < now() - interval '3 days') as sin_mover_3_dias
from etapa_comercial_def d
left join ult_etapa u on u.etapa_codigo = d.codigo and u.lead_id not in (select lead_id from cerrados)
where d.activa
group by d.orden, d.nombre
order by d.orden;
```

## «¿Quién necesita seguimiento?» · escribieron último y nadie contestó

```sql
with ultimo as (
  select distinct on (m.conversacion_id) m.conversacion_id, m.actor, m.cuerpo, m.enviado_en
  from mensaje m
  order by m.conversacion_id, m.enviado_en desc
)
select c.nombre, right(c.telefono, 4) as tel4, u.enviado_en,
       round(extract(epoch from now() - u.enviado_en) / 3600) as horas_esperando,
       left(u.cuerpo, 140) as ultimo_mensaje
from ultimo u
join conversacion cv on cv.id = u.conversacion_id and cv.abierta
join contacto c on c.id = cv.contacto_id
where u.actor = 'contacto'
order by u.enviado_en asc;
```

Y los que tienen una próxima acción vencida:

```sql
select e.nombre, o.siguiente_paso, o.siguiente_paso_en
from oportunidad o join entidad_comercial e on e.id = o.entidad_id
where o.siguiente_paso_en < now()
order by o.siguiente_paso_en;
```

## «¿Qué objeciones están saliendo?»

```sql
select ev.meta->>'categoria' as objecion,
       count(distinct ev.subject_id) as personas,
       count(*) filter (where (ev.meta->>'resuelta')::boolean) as resueltas,
       (array_agg(ev.meta->>'cita' order by ev.ocurrido_en desc))[1:3] as ejemplos
from evento_comercial ev
where ev.tipo_evento = 'objecion_detectada'
  and ev.ocurrido_en >= now() - interval '7 days'
  and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
group by 1
order by personas desc;
```

Para preguntas repetidas, la misma consulta con `tipo_evento = 'pregunta_realizada'`, y agrega cuántas quedaron sin responder (`(meta->>'respondida')::boolean = false`). Una pregunta sin respuesta que se repite es un hueco del guion, no una objeción.

## «¿Dónde se caen?» · avance entre etapas

```sql
with alcanzo as (
  select ev.subject_id as lead_id, max(d.orden) as orden_max
  from evento_comercial ev
  join etapa_comercial_def d on d.codigo = ev.etapa_codigo
  where ev.subject_type = 'entidad'
    and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
  group by ev.subject_id
)
select d.orden, d.nombre,
       count(a.lead_id) filter (where a.orden_max >= d.orden) as llegaron
from etapa_comercial_def d cross join alcanzo a
where d.activa
group by d.orden, d.nombre
order by d.orden;
```

La conversión de una etapa a la siguiente es `llegaron(k+1) / llegaron(k)`. Repórtala siempre con n. Con menos de 20 personas en la etapa base, dilo: «muestra chica, es una señal, no una tasa».

**Cuidado:** si a partir de cierta etapa sólo se registran propuestas aprobadas, una caída puede ser falta de aprobación, no que los leads se detuvieron. Revisa cuántas propuestas siguen pendientes en esa etapa antes de concluir.

## «¿Qué tan rápido contestamos?»

Usa Zernio directamente: `inbox_analytics_get_inbox_response_time` con cada `account_id` de `laboratorio.channels` y el periodo. Reporta la mediana y el p90. `sampleSize` sólo cuenta conversaciones que sí recibieron respuesta: las no contestadas salen de la consulta de seguimiento de arriba. Dilo junto.

## «Compara esta semana contra la pasada»

Mismas consultas con dos ventanas del mismo largo. Sólo compara si las dos tienen cobertura aprobada y la misma versión de regla (`regla_version`). Si algo cambió en medio (guion, precio, oferta, campaña), dilo: la diferencia no se puede atribuir a una sola causa.

## «¿Qué le dijo [nombre]?» o «¿En qué quedó [nombre]?»

Busca el lead por nombre o teléfono en `contacto`, lee `conversacion.resumen` y sus últimos eventos. Si hace falta el texto exacto, búscalo en Zernio con `messages_search_inbox_conversations`. Contesta con la ficha corta y la siguiente acción.

## Preguntas que todavía no se pueden contestar

Dilo directamente cuando pregunten por esto:
- **Ventas o conversión a pago reales**: sólo si `laboratorio.revenue_source` está conectada. Si no, lo único disponible es «pago declarado en chat».
- **Sin respuesta, vencidas o nutrición**: se calculan con la cadencia de `laboratorio.followup`. Si sigue sin configurar, no se calculan.
- **Conversaciones anteriores a la activación**: el histórico no está incluido en el laboratorio.
- **Campaña de origen**: sólo cuando Zernio trae `adAttribution`.
