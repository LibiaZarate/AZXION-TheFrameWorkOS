-- Modelo de BI del laboratorio · vistas de solo lectura (esquema estrella)
-- Se crean una vez, con aprobación de laboratorio.approver. No escriben datos:
-- derivan todo de las tablas que ya llenan las otras skills.
-- Reemplaza <db_schema> antes de correr.
set search_path to "<db_schema>";

-- Eventos vigentes: excluye los compensados y los compensatorios.
create or replace view bi_evento_vigente as
select e.*
from evento_comercial e
where e.tipo_evento <> 'event_compensated'
  and not exists (select 1 from evento_comercial c where c.compensa_evento_id = e.id);

-- ── DIMENSIONES ──
create or replace view bi_dim_fecha as
select d::date as fecha,
       extract(isodow from d)::int as dia_semana,
       to_char(d, 'IYYY-"S"IW') as semana_iso,
       to_char(d, 'YYYY-MM') as mes
from generate_series((select coalesce(min(ocurrido_en), now()) from evento_comercial)::date,
                     current_date, interval '1 day') d;

create or replace view bi_dim_etapa as
select codigo, nombre, orden, zona from etapa_comercial_def;

create or replace view bi_dim_lead as
select e.id as lead_id,
       left(e.id::text, 8) as lead_corto,          -- nunca nombre ni teléfono
       (select i.canal from identidad_canal i where i.entidad_id = e.id
         order by i.creado_en limit 1) as canal,
       e.creado_en::date as fecha_alta,
       (select meta->>'tipo' from bi_evento_vigente v
         where v.subject_type = 'entidad' and v.subject_id = e.id
           and v.tipo_evento = 'tipo_conversacion_clasificado'
         order by ocurrido_en desc limit 1) as tipo_conversacion,
       (select etapa_codigo from bi_evento_vigente v
         where v.subject_type = 'entidad' and v.subject_id = e.id and v.etapa_codigo is not null
         order by ocurrido_en desc limit 1) as etapa_actual,
       (select max(d.orden) from bi_evento_vigente v join etapa_comercial_def d on d.codigo = v.etapa_codigo
         where v.subject_type = 'entidad' and v.subject_id = e.id) as orden_maximo,
       exists (select 1 from bi_evento_vigente v where v.subject_type = 'entidad'
         and v.subject_id = e.id and v.tipo_evento = 'perdida') as perdido,
       exists (select 1 from bi_evento_vigente v where v.subject_type = 'entidad'
         and v.subject_id = e.id and v.tipo_evento = 'no_es_lead') as no_es_lead
from entidad_comercial e;

-- Puente lead ↔ mensajes (por el identificador del canal).
create or replace view bi_lead_mensaje as
select i.entidad_id as lead_id, cv.canal::text as canal, m.id as mensaje_id,
       m.enviado_en, case when m.actor = 'contacto' then 'entrante' else 'saliente' end as direccion
from identidad_canal i
join contacto c on c.telefono = i.identificador
join conversacion cv on cv.contacto_id = c.id
join mensaje m on m.conversacion_id = cv.id;

-- ── HECHOS ──
-- Un renglón por evento vigente: la tabla de hechos principal.
create or replace view bi_fct_evento as
select e.id as evento_id, e.subject_id as lead_id, e.ocurrido_en::date as fecha,
       e.tipo_evento, e.etapa_codigo, e.etapa_anterior, e.causa,
       e.meta->>'categoria' as categoria, e.meta->>'etapa' as etapa_al_ocurrir,
       (e.meta->>'respondida')::boolean as respondida,
       (e.meta->>'resuelta')::boolean as resuelta,
       (e.meta->>'fup_numero')::int as fup_numero,
       e.meta->>'tipo_recurso' as tipo_recurso,
       e.valor_estimado, e.valor_moneda, e.valor_confianza, e.fuente_sistema
from bi_evento_vigente e where e.subject_type = 'entidad';

-- Mensajes por día y dirección (volumen y carga).
create or replace view bi_fct_mensaje_dia as
select enviado_en::date as fecha, canal, direccion,
       count(*) as mensajes, count(distinct lead_id) as leads
from bi_lead_mensaje group by 1, 2, 3;

-- ── MÉTRICAS LISTAS PARA EL TABLERO ──
-- Embudo acumulado: un lead cuenta en cada etapa hasta la más alta que alcanzó
-- (si saltó de contactada a propuesta, también cuenta en las intermedias).
create or replace view bi_embudo as
select d.orden, d.codigo, d.nombre, count(l.lead_id) as leads_alcanzaron
from etapa_comercial_def d
left join bi_dim_lead l on l.orden_maximo >= d.orden and not l.no_es_lead
group by 1, 2, 3 order by 1;

-- KPIs por semana.
create or replace view bi_kpi_semana as
select to_char(fecha, 'IYYY-"S"IW') as semana,
       count(distinct lead_id) as leads_con_actividad,
       count(*) filter (where tipo_evento = 'objecion_detectada') as objeciones,
       count(*) filter (where tipo_evento = 'pregunta_realizada') as preguntas,
       count(*) filter (where tipo_evento = 'pregunta_realizada' and respondida is false) as preguntas_sin_respuesta,
       count(*) filter (where tipo_evento = 'seguimiento_enviado') as seguimientos,
       count(*) filter (where tipo_evento = 'recurso_enviado') as recursos,
       count(*) filter (where tipo_evento = 'pago_recibido') as pagos_confirmados,
       count(*) filter (where tipo_evento = 'pago_declarado_en_chat') as pagos_declarados,
       sum(valor_estimado) filter (where tipo_evento = 'pago_recibido') as ingreso_confirmado
from bi_fct_evento group by 1 order by 1;

-- Objeciones y preguntas: personas únicas por categoría y etapa.
create or replace view bi_voz_del_cliente as
select tipo_evento, categoria, etapa_al_ocurrir,
       count(distinct lead_id) as personas, count(*) as menciones,
       count(*) filter (where resuelta or respondida) as atendidas
from bi_fct_evento
where tipo_evento in ('objecion_detectada','pregunta_realizada')
group by 1, 2, 3;

-- Seguimiento: respuesta por número de FUP.
create or replace view bi_seguimiento_efectividad as
select f.fup_numero, count(*) as enviados,
       count(*) filter (where exists (
         select 1 from bi_lead_mensaje m
         where m.lead_id = f.lead_id and m.direccion = 'entrante'
           and m.enviado_en::date between f.fecha and f.fecha + 2)) as con_respuesta_48h
from bi_fct_evento f where f.tipo_evento = 'seguimiento_enviado'
group by 1 order by 1;

-- Cohortes: leads por semana de alta y cuántos llegaron a cada etapa.
create or replace view bi_cohorte as
select to_char(l.fecha_alta, 'IYYY-"S"IW') as cohorte, d.orden, d.codigo,
       count(*) filter (where l.orden_maximo >= d.orden) as alcanzaron,
       count(*) as tamano_cohorte
from bi_dim_lead l cross join etapa_comercial_def d
where not l.no_es_lead
group by 1, 2, 3;

-- Salud del dato: última medición por canal y dimensión.
create or replace view bi_calidad as
select distinct on (segmento, dimension) segmento as canal, dimension, score,
       universo_esperado, universo_observado, medido_en
from data_quality_observation order by segmento, dimension, medido_en desc;
