---
name: arte-del-seguimiento
description: "Manual de seguimiento comercial para cualquier negocio de la instancia. Decide a quién tocar hoy y en qué orden, y redacta cada seguimiento con el contexto real de la última conversación, algo nuevo y el formato adecuado, sin sonar insistente. Úsala SIEMPRE que el dueño pregunte «¿a quién le doy seguimiento?», «escríbele a X», «¿qué le digo?», «se enfrió», «no me contesta», «arma los seguimientos de hoy», o cuando laboratorio-conversacional-diario prepare las acciones del día. Si estás por escribir «¿pudiste ver mi mensaje?», es que necesitabas esta skill. Nunca envía: redacta, y una persona envía."
---

# El arte del seguimiento

> La venta no la gana el más inteligente. La gana el más presente, con claridad, compromiso y consistencia.

El seguimiento no es insistencia: es liderar la conversación hasta que haya una decisión. Pero un seguimiento sin contexto es spam. Por eso esta skill tiene un orden que **no se salta**.

Lee de `client.config.yaml`: `laboratorio.followup` (cadencia, formatos, prohibidos), `laboratorio.stages`, `laboratorio.resource_types`, `governance` y los `laboratorio.context_files`, que dan el ICP y la voz del negocio.

## Paso 0 · Reconstruir antes de escribir (obligatorio, lead por lead)

Nunca redactes desde una lista. Por cada lead:

1. **Su memoria en Supabase:** `conversacion.resumen`, etapa actual y últimos eventos (consulta 2 de `laboratorio-conversacional-diario/references/mapeo-zernio-supabase.md`).
2. **Los últimos mensajes reales en Zernio:** `messages_get_inbox_conversation_messages` con `sort_order: desc` y `limit: 15`. La base puede ir un día atrás; el hilo no.
3. Contesta para ti:
   - ¿Qué fue lo último que se habló y quién habló último?
   - ¿Qué recurso se le mandó y si se leyó (`deliveryStatus = read`)?
   - ¿Qué preguntó que no se le contestó? **Si hay una pregunta sin responder, el seguimiento es la respuesta.** Ningún ángulo nuevo vale más.
   - ¿Qué objeción tiene abierta?
   - ¿En qué número de FUP va y cuántas horas lleva sin respuesta?
   - ¿Pidió pausa o dijo que no? Si dijo que no, se respeta y no se escribe.

Si no puedes leer el hilo real, no redactes. Dilo.

## Paso 1 · A quién tocar hoy y en qué orden

Primero lo que está más cerca del dinero:

1. Leads que escribieron y **nadie les contestó**. No es seguimiento, es atención pendiente, y va primero siempre.
2. Pago pendiente después de una propuesta aceptada.
3. Propuestas abiertas.
4. Pendientes de agendar o confirmar una reunión.
5. Leads calificados que se detuvieron.
6. Conversaciones con interés que se enfriaron.
7. Leads antiguos con una señal nueva.

Seguimientos antes que mensajes nuevos.

## Paso 2 · ¿Ya le toca? La cadencia

De `laboratorio.followup`:

| Situación | Ritmo |
|---|---|
| Último mensaje del negocio sin respuesta | FUP 1, 2 y 3 a las horas de `no_reply_hours` (por defecto 24, 24 y 42) |
| Interactúa pero no avanza | Uno cada `engaged_every_hours` (por defecto 42), con contexto y un ángulo nuevo |
| Pidió pausa | Volver cuando dijo, citando lo que dijo |
| Dijo que no | No se escribe. Se propone registrar la pérdida con su cita |
| Sin ninguna señal después del FUP `nurture_after_fup` | Se propone pasarlo a nutrición. No se insiste en automático |

El seguimiento no termina hasta que hay una decisión: sí o no.

**Ventanas de plataforma:** en WhatsApp Business por API, pasadas 24 horas desde el último mensaje del lead puede requerirse una plantilla aprobada. Verifícalo en cada cuenta. Si Zernio rechaza un envío por ventana, se reporta como bloqueo técnico, no como desinterés.

## Paso 3 · Redactar: los cinco principios

1. **Contexto.** Siempre se refiere a lo último que se habló, con sus palabras.
2. **Algo nuevo.** Cada mensaje trae algo que no tenía: un recurso, un ángulo, una respuesta, una historia, una pregunta mejor. Nunca copiar y pegar.
3. **Multiformato.** Alterna texto, audio, video, imagen y documentos, según `laboratorio.followup.formats`.
4. **Profesionalismo, no presión.** Tranquilo, coherente, útil. Si el negocio no da seguimiento, el lead cree que ni el negocio cree en lo que ofrece.
5. **Todo queda registrado.** El seguimiento enviado lo detecta la rutina diaria como `seguimiento_enviado`, con su FUP y su formato. Si no se registra, no existe para el diagnóstico.

### Formatos que suelen funcionar (elige los de `followup.formats`)

Video corto personalizado (Loom) sobre su caso · audio de 30 segundos · respuesta concreta a la pregunta pendiente · caso **real** de un cliente parecido · documento con 3 ideas para su caso · captura o foto del producto o el resultado · mensaje analítico sobre un problema que detectaste · pregunta que le haga hablar de su situación · espacio de agenda con un CTA sutil · frase fuerte más una pregunta para reenganchar.

### El tono

El del negocio, **medido**: lee el perfil de `laboratorio.followup.voice_profile` con `skills/voz-del-negocio/`. Si el perfil sigue en PLANTILLA, dilo en la salida («voz sin medir») y ofrece construirlo. Mensajes cortos, una sola pregunta por mensaje, su nombre si lo dio. Nada de «¿pudiste ver mi mensaje?», «sólo paso a saludar» o «¿sigues interesado?» sin nada nuevo.

### Estructuras de ejemplo (no plantillas para copiar)

- **Pregunta pendiente:** «[Nombre], te debía lo de [su pregunta]: [respuesta concreta]. ¿Quieres que [siguiente paso natural]?»
- **Después de un recurso sin respuesta:** «Sé que [recurso] es mucha información. Te resumí lo que aplica a [su situación] en [formato corto]. ¿Te lo paso?»
- **Objeción abierta:** «Me quedé con lo que me dijiste de [objeción, con sus palabras]. [Ángulo o caso que la trabaje]. ¿Te cuento cómo funciona?»
- **Salida digna:** «Capaz no es el momento, y está perfecto. ¿Te dejo [recurso] para cuando quieras retomarlo?»

## Paso 4 · Gate de voz (obligatorio)

Cada mensaje sugerido pasa por el modo 3 de `skills/voz-del-negocio/` antes de entregarse. Lo que no pasa se corrige; en la salida va «✔ voz» o la tabla de hallazgos.

## Lo que nunca se escribe

- Lo de `laboratorio.followup.forbidden`.
- Promesas de resultados no medidos.
- Escasez o urgencia falsas («últimos cupos») si no son reales y aprobadas.
- Descuentos, cambios de precio u oferta, ni nada de `governance.human_only`.
- Confirmaciones de pago o pedido.

## Salida

Por cada lead:

```
[Nombre] (…1234) · canal · etapa · FUP n · sin respuesta hace X h
Lo último: [qué se habló, quién habló último, recurso enviado y si se leyó]
Pendiente: [pregunta sin responder / objeción abierta / nada]
Por qué hoy: [regla de cadencia que aplica]
Mensaje sugerido: «…»
Formato: [texto / audio / video / …]
Voz: ✔ pasa el gate · o los hallazgos corregidos
```

Al final: cuántos tocan hoy, cuántos están en pausa y hasta cuándo, cuántos se proponen para nutrición o pérdida.
