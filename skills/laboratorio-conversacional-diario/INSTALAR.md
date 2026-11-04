# Instalar el laboratorio comercial en una instancia

Sirve para cualquier negocio que venda por conversaciones (WhatsApp, Instagram, Facebook) y tenga su instancia del framework. Quien implementa hace la parte técnica; el dueño toma las decisiones.

## 1 · Requisitos

- Instancia del framework con Supabase aislado y las migraciones `00-base.sql` y `05-comercial.sql` aplicadas.
- Cuenta de Zernio del negocio con sus canales conectados.
- Agente con conectores: Supabase (`@supabase`), Zernio (MCP `https://mcp.zernio.com/mcp`, se inicia sesión con la cuenta del negocio, sin llave que copiar) y GitHub.
- ICP y SOP comercial del negocio escritos en el repo.

## 2 · Configurar `client.config.yaml` → bloque `laboratorio`

Todo lo propio del negocio vive ahí. Las skills no traen nada fijo. Llena cada valor entre corchetes:

| Campo | Qué es | De dónde sale |
|---|---|---|
| `db_schema` | Esquema donde quedaron las tablas | Supabase |
| `approver` | Quién aprueba etapas, pérdidas y experimentos | El dueño |
| `context_files` | ICP y SOP comercial | El repo |
| `channels` | Plataforma, `zernio_account_id` e `identity` de cada canal | `accounts_list` de Zernio |
| `phone` | Código de país y dígitos nacionales | El mercado del negocio |
| `stages` | Etapas del embudo con su evidencia observable | Descubrimiento con el dueño |
| `observable_stages` | Cuáles registra la IA sola y si está aprobado | Decisión del dueño |
| `revenue_stage` / `revenue_source` | Etapa de pago y sistema que la confirma | El dueño |
| Catálogos | Objeciones, preguntas, recursos y causas | Base genérica + las del negocio |
| `followup` | Cadencia, formatos y lo prohibido | Decisión del dueño |

Con `laboratorio.enabled: true`, `python3 scripts/validate_framework.py --instancia` falla mientras quede algún valor entre corchetes. Esa es la compuerta.

## 3 · Decisiones del dueño (registrarlas como decisiones versionadas)

1. **Autorizar la captura real** (`security.real_data_import_authorized: true`). Antes, revisar el aviso de privacidad y la base legal para tratar las conversaciones.
2. **Etapas observables automáticas** (`observable_stages.auto_approved`). Si es `false`, todo se propone y el dueño aprueba en lote.
3. **Catálogos** de objeciones, preguntas y causas.
4. **Cadencia de seguimiento** y qué se considera «sin respuesta».
5. **Umbral de cobertura** (`quality_gates.minimum_metric_coverage`) para que un reporte cuente como medible.

Mientras la decisión 1 no esté, las skills funcionan en **modo observación**: leen, analizan y reportan, y no escriben.

## 4 · Cargar el catálogo de etapas (una vez)

```sql
insert into "<db_schema>".etapa_comercial_def (codigo, nombre, orden, zona, evidencia_requerida) values
  ('<code>', '<label>', 1, 'comercial', '<evidence>')
  -- una fila por cada etapa de laboratorio.stages, en el mismo orden
on conflict (codigo) do nothing;
```

## 5 · Apuntar el agente a las skills

En `CLAUDE.md` de la instancia (y en `AGENTS.md` o en las instrucciones del proyecto si usan Codex o ChatGPT), en el arranque:

```
Cuando el dueño pida el reporte del día, revisar o actualizar conversaciones,
leads, seguimientos, objeciones o etapas, sigue
`skills/laboratorio-conversacional-diario/SKILL.md`. Para diagnóstico usa
`skills/arquitecto-comercial/`; para seguimientos, `skills/arte-del-seguimiento/`;
para calidad, `skills/curacion-de-datos/`; para tableros, `skills/inteligencia-de-negocio/`. Ninguna opina sobre un lead que no se
actualizó ese día con su conversación real.
```

## 6 · Primera corrida y aceptación

1. El dueño escribe «dame el reporte de ayer» (modo observación).
2. Quien implementa revisa a mano 5 conversaciones contra sus fichas: etapa, preguntas, objeciones, recurso y quién tiene la pelota.
3. Lo que no coincida se corrige en la configuración (catálogos, evidencia de etapas) o en el ICP, y se vuelve a correr.
4. Cuando coinciden y la captura real está aprobada, se activa el modo laboratorio.

## 6a · Medir la voz del negocio

Con al menos un mes de mensajes guardados, correr el modo «construir» de `skills/voz-del-negocio/`. Hasta entonces, los seguimientos salen marcados «voz sin medir».

## 6b · Programar las rutinas (con el contrato)

1. Llenar `inteligencia/rutinas/vencimientos.md` (plan de Zernio, tokens, tarjeta, dominio).
2. Programar **primero `vigia`** y después `laboratorio-diario`, en la herramienta del cliente, si permite tareas con conectores. El prompt de cada una sólo dice: «Lee `skills/CONTRATO-DE-RUTINAS.md` y `skills/<skill>/SKILL.md` y ejecútalo».
3. Correr cada una a mano una vez y leer su log en `inteligencia/rutinas/log/`.
4. Sólo entonces poner `programada: true` en `client.config.yaml` → `rutinas`. Escrita, programada, ejecutada y verificada son cuatro estados.

## 7 · Uso diario

Cada mañana: **«Reporte de ayer»**. Durante el día, cualquier pregunta: «¿quién necesita seguimiento?», «¿dónde se caen?», «¿qué objeciones salieron?». Que la corrida llegue sola en la mañana depende de que la herramienta del cliente permita tareas programadas con conectores: se verifica en cada caso.

## Lo que no hace

No envía mensajes, no contesta por el negocio, no confirma pagos, no recupera conversaciones anteriores a la activación salvo que se acuerde aparte, y no crea integraciones nuevas.
