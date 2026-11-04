# Mapeo Zernio → Supabase

Contrato de datos de la rutina diaria. Las tablas son las de `infraestructura/supabase/00-base.sql` y `05-comercial.sql` del repositorio. Versión de regla: `lab-v0.1`. Cada evento que escribas lleva `regla_version = 'lab-v0.1'`.

## Convenciones para escribir SQL con `execute_sql`

- **Esquema.** Las tablas viven en `laboratorio.db_schema` de `client.config.yaml`; en este documento aparece como `<db_schema>`. Va **entre comillas dobles** (puede llevar espacios o mayúsculas). Empieza cada llamada con `set search_path to "<db_schema>";`. `<approver>` es `laboratorio.approver` y `<timezone>` es `client.timezone`.
- **Texto libre** (mensajes, citas, resúmenes): usa comillas de dólar, `$m$texto$m$`, para que apóstrofos y saltos de línea no rompan el SQL. Si el texto contiene `$m$`, cambia la etiqueta (`$t1$…$t1$`).
- **JSON**: arma `meta` con `jsonb_build_object(...)`, nunca escribiendo JSON a mano.
- **Lotes**: inserta los mensajes de una conversación en un solo `insert … select from (values …)`. Hasta unos 50 mensajes por llamada.
- **Idempotencia**: todo `insert` lleva `on conflict do nothing` o `where not exists`. Correr la rutina dos veces deja la base igual.

## Lo que devuelve Zernio (verificado contra ejecución real el 2026-11-03)

`messages_list_inbox_conversations` → lista bajo **`data`**. Cada conversación trae:

| Campo | Uso |
|---|---|
| `id` | id de conversación de Zernio. Se guarda en `mensaje.meta.zernio_conversation_id` |
| `accountId` | la cuenta del canal. Filtra siempre por los `laboratorio.channels[].zernio_account_id` |
| `participantId` | en WhatsApp y SMS **es el teléfono** (sólo dígitos, sin `+`). En Instagram y Facebook es un id de plataforma: la llave es `participantUsername` |
| `participantName` | nombre de perfil. Si es igual al teléfono, no hay nombre: guarda `null` |
| `updatedTime` | última actividad. Sirve para cortar la paginación por periodo |
| `adAttribution` | si viene, de qué anuncio llegó. Va a `touchpoint` |
| `pagination.hasMore` / `nextCursor` | seguir paginando |

`messages_get_inbox_conversation_messages` → lista bajo **`messages`** (no `data`). Cada mensaje trae:

| Campo | Uso |
|---|---|
| `id` | id único del mensaje en la plataforma (en WhatsApp, `wamid…`). Es la llave de idempotencia; en este documento aparece como `<wamid>` |
| `direction` | `incoming` (el lead) / `outgoing` (el negocio) |
| `message` | texto. Puede venir vacío si sólo hay adjunto |
| `attachments` | adjuntos. No se descargan; se anota tipo y cantidad |
| `createdAt` / `sentAt` | cuándo ocurrió (UTC) |
| `deliveryStatus` | `sent` / `delivered` / `read`. **`sent` no es entrega** |
| `metadata.source`, `sentVia` | ayudan a saber si el saliente lo mandó una persona o una automatización |
| `isDeleted`, `isEdited` | se anotan en `meta`; un mensaje borrado no se usa como evidencia |

## Identidad del lead (llave)

Según `laboratorio.channels[].identity`:

- **`phone`** (WhatsApp, SMS): llave = `laboratorio.phone.country_code` + los últimos `laboratorio.phone.national_digits` dígitos. Con 52 y 10 dígitos, `5215548780435` y `525548780435` son la misma persona: `525548780435`. Un número de otro país se guarda tal cual, con `meta.telefono_extranjero = true`.
- **`username`** (Instagram, Facebook): llave = `participantUsername` en minúsculas y sin `@`. `identidad_canal.canal` = la plataforma.
- La misma persona por dos canales **no se fusiona sola**: se propone revisión humana. `contacto.telefono` guarda la llave aunque sea un usuario (es la columna única de la tabla base).

## Actor de los mensajes salientes

- `incoming` → `contacto`.
- `outgoing` con `metadata.source = 'whatsapp_business_app'` y `sentVia` vacío → `humano` (el equipo escribió desde la app).
- `outgoing` con `sentVia` lleno o `source` de API o flujo automático → `sistema`.
- Cualquier otro caso → `humano`, con `meta.actor_inferido = true`.

Esto se verificó en una cuenta de WhatsApp de AZXION. En la primera corrida sobre una cuenta nueva, revisa los valores reales de `metadata.source` y `sentVia` y repórtalos en la sección de calidad.

---

`<plataforma>` es la del canal (`whatsapp`, `instagram`…). `<canal_t>` es el valor del enum de la tabla base: `whatsapp`, `instagram`, `facebook`, `web`, `telefono`, `presencial` u `otro` (Telegram y SMS van como `otro`).

## Consulta 0 · ¿Existe el esquema y están las tablas?

```sql
select table_schema, table_name
from information_schema.tables
where table_schema = '<db_schema>'
order by table_name;
```

Tablas que la rutina necesita: `contacto`, `conversacion`, `mensaje`, `entidad_comercial`, `identidad_canal`, `touchpoint`, `etapa_comercial_def`, `oportunidad`, `evento_comercial`, `decision_comercial`, `data_quality_observation`. Si falta una, detente y avisa a Libia.

## Consulta 1 · Catálogo de etapas

```sql
set search_path to "<db_schema>";
select codigo, nombre, orden, exige_causa from etapa_comercial_def where activa order by orden;
```

Deben coincidir con `laboratorio.stages` (códigos y orden). Si está vacío o no coincide, avisa. La carga inicial está en `INSTALAR.md`.

## Consulta 2 · Memoria del lead antes de analizar

```sql
set search_path to "<db_schema>";
select e.id as lead_id, c.id as contacto_id, cv.id as conversacion_id, cv.resumen,
       o.id as oportunidad_id, o.siguiente_paso, o.siguiente_paso_en,
       (select ev.etapa_codigo from evento_comercial ev
         where ev.subject_type = 'entidad' and ev.subject_id = e.id and ev.etapa_codigo is not null
           and not exists (select 1 from evento_comercial x where x.compensa_evento_id = ev.id)
         order by ev.ocurrido_en desc limit 1) as etapa_actual
from identidad_canal i
join entidad_comercial e on e.id = i.entidad_id
left join contacto c on c.telefono = i.identificador
left join conversacion cv on cv.contacto_id = c.id and cv.canal = '<canal_t>' and cv.abierta
left join lateral (select * from oportunidad where entidad_id = e.id order by creada_en desc limit 1) o on true
where i.canal = '<plataforma>' and i.fuente_sistema = 'zernio' and i.identificador = '<llave>';
```

Si no regresa filas, es un lead nuevo. Para ver sus últimos eventos:

```sql
set search_path to "<db_schema>";
select tipo_evento, etapa_codigo, causa, ocurrido_en, meta->>'cita' as cita, meta->>'confianza' as confianza
from evento_comercial
where subject_type = 'entidad' and subject_id = '<lead_id>'
order by ocurrido_en desc limit 30;
```

---

## Escrituras (sólo en modo laboratorio), en este orden

### 1 · Identidad del lead → `entidad_comercial` + `identidad_canal` + `contacto`

```sql
set search_path to "<db_schema>";
with existente as (
  select entidad_id from identidad_canal
  where canal = '<plataforma>' and identificador = '<llave>' and fuente_sistema = 'zernio'
), nueva as (
  insert into entidad_comercial (tipo, nombre)
  select 'persona', $n$<nombre o null>$n$ where not exists (select 1 from existente)
  returning id
), ident as (
  insert into identidad_canal (entidad_id, canal, identificador, confirmada, fuente_sistema)
  select id, '<plataforma>', '<llave>', true, 'zernio' from nueva
  returning entidad_id
)
select coalesce((select entidad_id from existente), (select entidad_id from ident)) as lead_id;
```

```sql
set search_path to "<db_schema>";
insert into contacto (telefono, nombre, canal_origen)
values ('<llave>', $n$<nombre o null>$n$, '<canal_t>')
on conflict (telefono) do update
  set nombre = coalesce(contacto.nombre, excluded.nombre), actualizado_en = now()
returning id as contacto_id;
```

`lead_id` (= `entidad_comercial.id`) es el identificador estable del lead en todo el sistema.

### 2 · Conversación → `conversacion`

Una conversación abierta de WhatsApp por contacto.

```sql
set search_path to "<db_schema>";
insert into conversacion (contacto_id, canal)
select '<contacto_id>', '<canal_t>'
where not exists (select 1 from conversacion where contacto_id = '<contacto_id>' and canal = '<canal_t>' and abierta);
select id as conversacion_id from conversacion
where contacto_id = '<contacto_id>' and canal = '<canal_t>' and abierta
order by creado_en desc limit 1;
```

### 3 · Mensajes nuevos → `mensaje`

```sql
set search_path to "<db_schema>";
insert into mensaje (conversacion_id, actor, cuerpo, enviado_en, meta)
select v.conv::uuid, v.actor::actor_t, v.cuerpo, v.enviado_en::timestamptz,
       jsonb_build_object('zernio_id', v.zid, 'zernio_conversation_id', v.zconv,
                          'direction', v.dir, 'delivery_status', v.estado,
                          'adjuntos', v.adjuntos, 'regla_version', 'lab-v0.1')
from (values
  ('<conversacion_id>', 'humano',   $m$<texto>$m$,      '2026-11-03T23:49:35Z', 'wamid.AAA', '<zconv>', 'outgoing', 'sent', 0),
  ('<conversacion_id>', 'contacto', $m$<texto>$m$,    '2026-11-03T23:55:27Z', 'wamid.BBB', '<zconv>', 'incoming', 'delivered', 0)
) as v(conv, actor, cuerpo, enviado_en, zid, zconv, dir, estado, adjuntos)
where not exists (select 1 from mensaje m where m.meta->>'zernio_id' = v.zid);
```

Si un mensaje sólo trae adjunto, `cuerpo = '(adjunto: imagen)'` (o el tipo que corresponda). `cuerpo` no puede ir vacío.

### 4 · Eventos de hecho → `evento_comercial`, `fuente_sistema = 'zernio'`

Sujeto: `subject_type = 'entidad'`, `subject_id = lead_id`. `oportunidad_id` sólo si ya existe.

| Evento | Cuándo | `fuente_evento_id` | Etapa (si la regla de etapas observables está aprobada) |
|---|---|---|---|
| `lead_captado` | primera vez que aparece la llave | `lead:<llave>` | `observable_stages.first_inbound` |
| `primer_contacto` | primer mensaje saliente del negocio en la historia del lead | `<wamid>` del saliente | `observable_stages.first_outbound` |
| `respuesta_recibida` | primer mensaje humano entrante de cada día, después de que el negocio ya contactó | `<wamid>` del entrante | `observable_stages.first_reply`, sólo la primera vez |
| `recurso_enviado` | el saliente lleva adjunto, enlace o material del negocio. `meta.recurso` ∈ `laboratorio.resource_types`; `meta.leido` = `true` si `deliveryStatus = read` | `<wamid>:recurso` | — |
| `propuesta_enviada` | el saliente es una propuesta o cotización armada para ese lead (además de su `recurso_enviado`) | `<wamid>:propuesta` | — |
| `seguimiento_enviado` | saliente del negocio cuyo mensaje anterior en el hilo también fue del negocio, con 20 h o más de diferencia. `meta.fup_numero` = cuántos salientes seguidos sin respuesta lleva (1, 2, 3…); `meta.formato` = texto, foto, audio… | `<wamid>:seguimiento` | — |
| `etiqueta_asignada` | si Zernio expone etiquetas del contacto y aparece una nueva. `meta.etiqueta` | `etiqueta:<llave>:<etiqueta>` | — |

En cada corrida, actualiza `meta.leido` de recursos ya registrados creando un evento nuevo `recurso_leido` (`<wamid>:leido`) cuando el estado cambie a `read`. No se edita el evento original.

Nunca retrocedas una etapa: si el lead ya está más adelante, el evento va con `etapa_codigo = null`. Si la regla de etapas observables **no** está aprobada, todos van con `etapa_codigo = null` y la etapa se propone (paso 6).

```sql
set search_path to "<db_schema>";
insert into evento_comercial
  (subject_type, subject_id, oportunidad_id, tipo_evento, etapa_codigo, etapa_anterior,
   actor_tipo, fuente_sistema, fuente_evento_id, evidencia_ref, regla_version, ocurrido_en, meta)
values
  ('entidad', '<lead_id>', null, 'primer_contacto', 'contactada', 'captada',
   'humano', 'zernio', 'wamid.AAA', 'wamid.AAA', 'lab-v0.1', '2026-11-03T23:49:35Z',
   jsonb_build_object('naturaleza', 'hecho'))
on conflict (fuente_sistema, fuente_evento_id) do nothing;
```

### 5 · Eventos de análisis → `evento_comercial`, `fuente_sistema = 'agente-ia'`

Lo que extraes al leer (ver `analisis-por-conversacion.md`). Todo evento de análisis lleva además `meta.etapa` = la etapa en que estaba el lead cuando ocurrió, para saber en qué punto del embudo aparece cada objeción o pregunta. `fuente_evento_id = '<wamid>:<tipo>:<n>'` (n = 1, 2… si un mismo mensaje tiene varias). `evidencia_ref` = el `wamid` que lo sostiene.

| `tipo_evento` | Naturaleza | `meta` obligatorio |
|---|---|---|
| `pregunta_realizada` | hecho | `cita`, `categoria`, `respondida` (true/false) |
| `objecion_detectada` | inferencia | `cita`, `categoria`, `confianza`, `resuelta` |
| `opcion_situacion_recibida` | declaración | `cita`, `situacion` |
| `modalidad_elegida` | declaración | `cita`, `ruta` (`acompanada`, `propia`, `precio_a`) |
| `presupuesto_recibido` | declaración | `cita`, `origen` (`espontaneo`/`solicitado`) + `valor_estimado`, `valor_moneda`, `valor_confianza = 'declarado'` en columnas |
| `necesidad_identificada` | inferencia | `cita`, `necesidad`, `confianza` |
| `pago_declarado_en_chat` | declaración | `cita`. **No es `pago_recibido`** |
| `tipo_conversacion_clasificado` | inferencia | `tipo`, `confianza`, `cita` |

```sql
set search_path to "<db_schema>";
insert into evento_comercial
  (subject_type, subject_id, tipo_evento, actor_tipo, actor_id, fuente_sistema, fuente_evento_id,
   evidencia_ref, regla_version, ocurrido_en, meta)
values
  ('entidad', '<lead_id>', 'objecion_detectada', 'agente', 'laboratorio-conversacional-diario', 'agente-ia',
   'wamid.BBB:objecion_detectada:1', 'wamid.BBB', 'lab-v0.1', '2026-11-03T23:55:27Z',
   jsonb_build_object('naturaleza', 'inferencia', 'categoria', 'miedo_al_riesgo',
                      'cita', $c$<cita literal>$c$, 'confianza', 'alta', 'resuelta', false))
on conflict (fuente_sistema, fuente_evento_id) do nothing;
```

### 6 · Oportunidad, próxima acción y propuestas de etapa

**Oportunidad.** Se crea cuando la conversación es comercial (`tipo = prospecto_nuevo`) y el lead respondió: ahí empieza la conversación comercial. Una por lead mientras no se cierre.

```sql
set search_path to "<db_schema>";
insert into oportunidad (entidad_id, responsable, siguiente_paso, siguiente_paso_en)
select '<lead_id>', '<approver>', $s$Enviar la propuesta con el presupuesto que declaró$s$, '2026-11-04T17:00:00Z'
where not exists (select 1 from oportunidad where entidad_id = '<lead_id>')
returning id;

update oportunidad
set siguiente_paso = $s$...$s$, siguiente_paso_en = '...', actualizada_en = now()
where id = '<oportunidad_id>';
```

`siguiente_paso` describe lo que una persona debería hacer. Nunca se envía.

**Propuesta de etapa, pérdida o descarte** → `decision_comercial`. Antes de insertar, revisa que no exista ya una propuesta igual pendiente para ese lead.

```sql
set search_path to "<db_schema>";
insert into decision_comercial (oportunidad_id, tipo, recomendacion, evidencia, calidad_evidencia, nivel_autoridad)
select '<oportunidad_id>', 'cambio_etapa', $r$Mover a <etapa_nueva>: <evento que lo justifica>$r$,
       jsonb_build_array(jsonb_build_object('lead_id', '<lead_id>', 'mensaje', 'wamid.CCC',
                                            'cita', $c$<cita literal del lead>$c$)),
       jsonb_build_object('lead_id', '<lead_id>', 'etapa_anterior', '<etapa_anterior>',
                          'etapa_propuesta', '<etapa_nueva>', 'confianza', 'alta', 'regla_version', 'lab-v0.1'),
       'aprobacion'
where not exists (
  select 1 from decision_comercial
  where estado = 'propuesta' and calidad_evidencia->>'lead_id' = '<lead_id>'
    and calidad_evidencia->>'etapa_propuesta' = '<etapa_nueva>');
```

`tipo` puede ser `cambio_etapa`, `perdida`, `no_es_lead` o `clasificacion_baja_confianza`. Para `perdida` y `no_es_lead`, `calidad_evidencia` lleva `causa` (ver catálogo en `analisis-por-conversacion.md`).

### 7 · Cuando el aprobador aprueba

```sql
set search_path to "<db_schema>";
update decision_comercial
set estado = 'aprobada', aprobada_por = '<approver>', aprobada_en = now()
where id = '<decision_id>' and estado = 'propuesta';

insert into evento_comercial
  (subject_type, subject_id, oportunidad_id, tipo_evento, etapa_codigo, etapa_anterior, causa,
   actor_tipo, actor_id, fuente_sistema, fuente_evento_id, evidencia_ref, regla_version, ocurrido_en, meta)
values
  ('entidad', '<lead_id>', '<oportunidad_id>', 'cambio_etapa', '<etapa_nueva>', '<etapa_anterior>', null,
   'humano', '<approver>', 'decision_comercial', '<decision_id>', 'wamid.CCC', 'lab-v0.1', now(),
   jsonb_build_object('naturaleza', 'decision_humana'))
on conflict (fuente_sistema, fuente_evento_id) do nothing;
```

- **Pérdida aprobada**: `tipo_evento = 'perdida'`, `etapa_codigo = null`, `etapa_anterior` = la etapa en que estaba, `causa` obligatoria.
- **No es lead aprobado**: `tipo_evento = 'no_es_lead'`, `etapa_codigo = null`, `causa` obligatoria. Sale de todos los denominadores.
- **Rechazada**: `update … set estado = 'rechazada'`. Si el aprobador dice a qué etapa va, registra esa en su lugar.
- **Corregir algo ya registrado**: nunca `update` ni `delete` en `evento_comercial` (un trigger lo impide). Inserta un evento nuevo `tipo_evento = 'event_compensated'` con `compensa_evento_id = '<id del evento equivocado>'` y, si corresponde, el evento correcto. Las consultas ya ignoran todo evento compensado.

### 8 · Memoria de la conversación → `conversacion.resumen`

Reescribe el resumen completo con lo que ya sabías y lo nuevo. Es la memoria que leerás mañana: debe bastar para retomar sin releer todo el hilo.

```sql
set search_path to "<db_schema>";
update conversacion set resumen = $r$(2026-11-03) ...ficha destilada...$r$ where id = '<conversacion_id>';
```

### 9 · Procedencia del anuncio → `touchpoint` (sólo si `adAttribution` viene lleno)

```sql
set search_path to "<db_schema>";
insert into touchpoint (entidad_id, canal, fuente, campana, anuncio, external_click_id, ocurrido_en, meta)
select '<lead_id>', '<plataforma>', 'meta_ads', $a$<campaña>$a$, $a$<anuncio>$a$, '<id>', '<fecha>',
       jsonb_build_object('regla_version', 'lab-v0.1')
where not exists (select 1 from touchpoint where entidad_id = '<lead_id>' and external_click_id = '<id>');
```

### 10 · Calidad del lote → `data_quality_observation`

```sql
set search_path to "<db_schema>";
insert into data_quality_observation
  (fuente_sistema, segmento, dimension, score, universo_esperado, universo_observado, detalle, meta)
values
  ('zernio', '<plataforma>', 'coverage', 0.97, 34, 33,
   $d$1 conversación no se pudo leer: error 400 de Zernio$d$,
   jsonb_build_object('periodo', '2026-11-03', 'resultado', 'aprobado con incidencias', 'regla_version', 'lab-v0.1'));
```

## Mejora pendiente (requiere migración aprobada por Libia)

Cuando la base crezca, conviene un índice para la verificación de duplicados en mensajes: `create index on mensaje ((meta->>'zernio_id'));`. La rutina **no** lo crea.
