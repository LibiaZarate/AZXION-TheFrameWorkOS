# Consultas de verificación

Todas empiezan con `set search_path to "<db_schema>";`. `:ini` y `:fin` son el periodo en UTC (por ejemplo `'2026-11-03T06:00:00Z'` y `'2026-11-04T06:00:00Z'` para el 3 de noviembre en Ciudad de México). `<laboratorio.objections>` y `<laboratorio.question_categories>` se reemplazan por las listas de `client.config.yaml`, entre comillas simples y separadas por coma.

## 1 · Cobertura contra Zernio

Universo: los `id` de conversación que `messages_list_inbox_conversations` devolvió con `updatedTime` dentro del periodo (lo cuenta la rutina diaria). Observado:

```sql
select count(distinct meta->>'zernio_conversation_id') as conversaciones_registradas
from mensaje
where enviado_en >= :ini and enviado_en < :fin;
```

Para saber cuáles faltan, compara la lista de ids de Zernio contra:

```sql
select distinct meta->>'zernio_conversation_id' from mensaje where enviado_en >= :ini and enviado_en < :fin;
```

Ojo: una conversación puede cambiar su `updatedTime` sin mensajes nuevos (por ejemplo, al archivarla). Si Zernio no tiene mensajes en el periodo para ese id, no cuenta como faltante.

## 2 · Unicidad

```sql
-- mensajes duplicados (debe ser 0)
select meta->>'zernio_id' as zid, count(*) from mensaje group by 1 having count(*) > 1;

-- llaves de teléfono sin normalizar (código de país + dígitos nacionales de laboratorio.phone; con 52 y 10: '^52[0-9]{10}$')
select telefono from contacto where canal_origen in ('whatsapp','telefono') and telefono !~ '^<country_code>[0-9]{<national_digits>}$';

-- posibles personas repetidas: mismo nombre, distinto teléfono
select lower(btrim(nombre)) as nombre, count(*) as leads, array_agg(right(telefono, 4)) as tel4
from contacto where nombre is not null
group by 1 having count(*) > 1;
```

## 3 · Integridad

```sql
select
  (select count(*) from entidad_comercial e where not exists (select 1 from identidad_canal i where i.entidad_id = e.id)) as leads_sin_identidad,
  (select count(*) from identidad_canal i where i.canal = 'whatsapp' and not exists (select 1 from contacto c where c.telefono = i.identificador)) as identidades_sin_contacto,
  (select count(*) from contacto c where not exists (select 1 from conversacion cv where cv.contacto_id = c.id)) as contactos_sin_conversacion;
```

## 4 · Clasificación

```sql
select count(distinct ev.subject_id) as respondieron_sin_tipo
from evento_comercial ev
where ev.tipo_evento = 'respuesta_recibida'
  and not exists (select 1 from evento_comercial t
                  where t.subject_id = ev.subject_id and t.tipo_evento = 'tipo_conversacion_clasificado'
                    and not exists (select 1 from evento_comercial x where x.compensa_evento_id = t.id));
```

## 5 · Evidencia

```sql
select tipo_evento, count(*) as sin_evidencia
from evento_comercial ev
where ((ev.etapa_codigo is not null and ev.tipo_evento <> 'lead_captado' and ev.evidencia_ref is null)
    or (ev.fuente_sistema = 'agente-ia' and (ev.meta->>'cita' is null
         or (ev.meta->>'naturaleza' = 'inferencia' and ev.meta->>'confianza' is null))))
  and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
group by 1;
```

## 6 · Catálogo

```sql
select tipo_evento, meta->>'categoria' as categoria, count(*)
from evento_comercial ev
where (tipo_evento = 'objecion_detectada' and meta->>'categoria' not in (<laboratorio.objections>))
   or (tipo_evento = 'pregunta_realizada' and meta->>'categoria' not in (<laboratorio.question_categories>))
group by 1, 2;

-- «otro» que se repite: candidato a categoría nueva
select tipo_evento, count(*) as veces, (array_agg(meta->>'cita'))[1:5] as citas
from evento_comercial
where meta->>'categoria' = 'otro' and ocurrido_en >= now() - interval '14 days'
group by 1;
```

## 7 · Recursos sin registrar

```sql
select count(*) as salientes_con_adjunto_sin_recurso
from mensaje m
where m.actor <> 'contacto' and coalesce((m.meta->>'adjuntos')::int, 0) > 0
  and not exists (select 1 from evento_comercial ev
                  where ev.tipo_evento = 'recurso_enviado' and ev.evidencia_ref = m.meta->>'zernio_id');
```

Los enlaces a material del negocio en el texto (su dominio, catálogo o agenda) se revisan igual, con `m.cuerpo ilike '%<dominio>%'`.

## 8 · Seguimientos sin registrar

Un saliente cuyo mensaje anterior también fue saliente del negocio, con 20 horas o más de diferencia, es un seguimiento:

```sql
with ordenado as (
  select m.*, lag(m.actor) over w as actor_prev, lag(m.enviado_en) over w as en_prev
  from mensaje m
  window w as (partition by m.conversacion_id order by m.enviado_en)
)
select count(*) as seguimientos_sin_registrar
from ordenado o
where o.actor <> 'contacto' and o.actor_prev is not null and o.actor_prev <> 'contacto'
  and o.enviado_en - o.en_prev >= interval '20 hours'
  and not exists (select 1 from evento_comercial ev
                  where ev.tipo_evento = 'seguimiento_enviado' and ev.evidencia_ref = o.meta->>'zernio_id');
```

## 9 · Memoria desactualizada

```sql
select cv.id, right(c.telefono, 4) as tel4
from conversacion cv join contacto c on c.id = cv.contacto_id
where exists (select 1 from mensaje m where m.conversacion_id = cv.id and m.enviado_en >= :ini and m.enviado_en < :fin)
  and (cv.resumen is null or cv.resumen not like '%(' || to_char((:fin::timestamptz - interval '1 day') at time zone '<timezone>', 'YYYY-MM-DD') || ')%');
```

## 10 · Frescura

```sql
select
  (select count(*) from decision_comercial where estado = 'propuesta' and creada_en < now() - interval '3 days') as propuestas_viejas,
  (select count(*) from oportunidad where siguiente_paso_en < now()) as acciones_vencidas;
```

## 11 · Consistencia

```sql
select
  (select count(*) from mensaje where enviado_en > now() + interval '5 minutes') as mensajes_en_el_futuro,
  (select count(distinct p.subject_id) from evento_comercial p
    where p.tipo_evento = 'perdida'
      and not exists (select 1 from evento_comercial x where x.compensa_evento_id = p.id)
      and exists (select 1 from evento_comercial r where r.subject_id = p.subject_id
                  and r.tipo_evento = 'respuesta_recibida' and r.ocurrido_en > p.ocurrido_en)
      and not exists (select 1 from evento_comercial a where a.subject_id = p.subject_id
                      and a.tipo_evento = 'opportunity_reactivated' and a.ocurrido_en > p.ocurrido_en)) as perdidas_que_volvieron;
```

Una pérdida que vuelve a escribir no se reactiva sola: se propone `opportunity_reactivated` al aprobador.

## Guardar el resultado

```sql
insert into data_quality_observation (fuente_sistema, segmento, dimension, score, universo_esperado, universo_observado, detalle, meta)
values ('supabase', '<plataforma>', 'coverage', 0.97, 34, 33, $d$falta 1, reparada$d$,
        jsonb_build_object('periodo', '2026-11-03', 'veredicto', 'aprobado con incidencias', 'regla_version', 'lab-v0.1'));
```

Dimensiones válidas de la tabla: `coverage`, `completeness`, `consistency`, `freshness`, `uniqueness`, `lineage`. Equivalencias: cobertura → `coverage`; integridad, clasificación, memoria y recursos → `completeness`; evidencia → `lineage`; catálogo y consistencia → `consistency`; frescura → `freshness`; unicidad → `uniqueness`.
