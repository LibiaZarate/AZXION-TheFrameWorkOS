# Consultas del diagnóstico

Todas empiezan con `set search_path to "<db_schema>";`. Todas ignoran eventos compensados. Reporta siempre n, el periodo y la fecha de corte. Fechas en `<timezone>`: la semana va de lunes 00:00 a domingo 23:59.

## 1 · Embudo por semana: actual, anterior y promedio de 4 semanas

Cuenta personas únicas que **llegaron por primera vez** a cada etapa dentro de la ventana.

```sql
with primera as (
  select ev.subject_id as lead_id, ev.etapa_codigo, min(ev.ocurrido_en) as llego
  from evento_comercial ev
  where ev.subject_type = 'entidad' and ev.etapa_codigo is not null
    and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
  group by 1, 2
), semana as (
  select date_trunc('week', now() at time zone '<timezone>') at time zone '<timezone>' as ini
)
select d.orden, d.nombre,
  count(p.lead_id) filter (where p.llego >= s.ini) as esta_semana,
  count(p.lead_id) filter (where p.llego >= s.ini - interval '7 days' and p.llego < s.ini) as semana_anterior,
  round(count(p.lead_id) filter (where p.llego >= s.ini - interval '28 days' and p.llego < s.ini) / 4.0, 1) as promedio_4_semanas
from etapa_comercial_def d
cross join semana s
left join primera p on p.etapa_codigo = d.codigo
where d.activa
group by d.orden, d.nombre
order by d.orden;
```

Conversión de un tramo = `etapa(k+1) ÷ etapa(k)` en la misma ventana. Hay dos cuidados:
- Como se permiten saltos, una etapa anterior puede quedar con menos personas que la siguiente. Si pasa, dilo y usa la consulta «llegaron al menos a» de `laboratorio-conversacional-diario/references/preguntas-del-dueno.md`.
- Revisa las propuestas de etapa pendientes (consulta 5). Si hay muchas en un tramo, la «caída» puede ser falta de aprobación, no conducta de las prospectos.

## 2 · Tiempo de primera respuesta del negocio

Zernio: `inbox_analytics_get_inbox_response_time` con cada `account_id` de `laboratorio.channels` y la semana. Reporta la mediana y el p90.

Las que nunca recibieron respuesta no entran en esa muestra. Cuéntalas aparte:

```sql
with ultimo as (
  select distinct on (m.conversacion_id) m.conversacion_id, m.actor, m.enviado_en
  from mensaje m order by m.conversacion_id, m.enviado_en desc
)
select count(*) as esperando_respuesta,
       count(*) filter (where u.enviado_en < now() - interval '24 hours') as mas_de_24h
from ultimo u join conversacion cv on cv.id = u.conversacion_id and cv.abierta
where u.actor = 'contacto';
```

## 3 · ¿Qué pasa después de cada recurso? (`laboratorio.resource_types`)

```sql
select ev.meta->>'recurso' as recurso,
       count(distinct ev.subject_id) as lo_recibieron,
       count(distinct ev.subject_id) filter (where ev.meta->>'leido' = 'true') as lo_leyeron,
       count(distinct ev.subject_id) filter (where exists (
         select 1 from evento_comercial r
         where r.subject_id = ev.subject_id and r.tipo_evento = 'respuesta_recibida'
           and r.ocurrido_en > ev.ocurrido_en and r.ocurrido_en < ev.ocurrido_en + interval '48 hours')) as respondieron_48h,
       count(distinct ev.subject_id) filter (where exists (
         select 1 from evento_comercial a
         where a.subject_id = ev.subject_id and a.etapa_codigo is not null and a.ocurrido_en > ev.ocurrido_en)) as avanzaron_despues
from evento_comercial ev
where ev.tipo_evento = 'recurso_enviado'
  and ev.ocurrido_en >= now() - interval '28 days'
  and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
group by 1
order by lo_recibieron desc;
```

## 4 · Objeciones y preguntas por etapa

```sql
select ev.meta->>'etapa' as etapa, ev.tipo_evento, ev.meta->>'categoria' as categoria,
       count(distinct ev.subject_id) as personas,
       (array_agg(ev.meta->>'cita' order by ev.ocurrido_en desc))[1:2] as citas
from evento_comercial ev
where ev.tipo_evento in ('objecion_detectada', 'pregunta_realizada')
  and ev.ocurrido_en >= now() - interval '7 days'
  and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
group by 1, 2, 3
order by personas desc;
```

La etapa donde una objeción se concentra dice más que su frecuencia total.

## 5 · Propuestas de etapa pendientes

```sql
select calidad_evidencia->>'etapa_propuesta' as etapa, count(*) as pendientes, min(creada_en) as la_mas_vieja
from decision_comercial
where estado = 'propuesta'
group by 1
order by 2 desc;
```

## 6 · Efecto del seguimiento

```sql
select (ev.meta->>'fup_numero')::int as fup,
       count(*) as enviados,
       count(*) filter (where exists (
         select 1 from evento_comercial r
         where r.subject_id = ev.subject_id and r.tipo_evento = 'respuesta_recibida'
           and r.ocurrido_en > ev.ocurrido_en and r.ocurrido_en < ev.ocurrido_en + interval '48 hours')) as con_respuesta_48h
from evento_comercial ev
where ev.tipo_evento = 'seguimiento_enviado'
  and ev.ocurrido_en >= now() - interval '28 days'
  and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
group by 1
order by 1;
```

## 7 · Proponer un experimento (sólo después del sí del aprobador se pasa a `activo`)

```sql
insert into experimento (codigo, hipotesis, variable_principal, metrica_primaria, metricas_guardrail,
                         muestra_minima, duracion_minima_dias, estado)
values ('EXP-2026-11-01',
        $h$Creemos que [causa] está provocando [resultado], porque observamos [evidencia n/N].$h$,
        '<variable>', '<etapa_k+1> / <etapa_k>', '{tiempo_primera_respuesta}',
        20, 14, 'borrador')
on conflict (codigo) do nothing;
```

Cuando el aprobador aprueba: `update experimento set estado = 'activo', iniciado_en = now() where codigo = '…' and estado = 'borrador';`. Al decidir: `estado = 'concluido'` o `'revertido'`, `concluido_en = now()` y `decision` (`mantener`, `iterar` o `revertir`).
