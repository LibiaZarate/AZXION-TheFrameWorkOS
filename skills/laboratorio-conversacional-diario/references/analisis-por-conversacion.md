# Cómo analizar una conversación

El valor del laboratorio está aquí. Un resumen genérico no le sirve al dueño. Le sirve saber, por cada persona, en qué punto está, qué la detiene, quién tiene la pelota y qué conviene hacer, y que cada respuesta se pueda rastrear hasta el mensaje exacto.

## Cómo leer

1. **Lee el hilo completo, no sólo el día.** Empieza por la memoria (`conversacion.resumen` y los eventos anteriores) y después lee el hilo de principio a fin. Un «ok» de hoy significa otra cosa si hace una semana preguntó el precio.
2. **Separa lo que pasó de lo que interpretas.** Hecho: la fuente lo confirma. Declaración: el lead lo dijo. Inferencia: tú lo interpretas, y lleva confianza (alta, media o baja) y cita.
3. **Cita literal.** Cada pregunta, objeción, presupuesto o situación lleva la frase exacta del lead (máximo 25 palabras) y el id del mensaje.
4. **Una opción elegida de un menú no es lenguaje espontáneo.** Si el negocio ofreció opciones y el lead eligió una, es una selección, no su forma de describirse.
5. **El silencio no tiene causa.** Se registra desde cuándo no responde, sin inventar el motivo.
6. **Usa el ICP de `laboratorio.context_files`** para decidir si encaja, qué señales cuentan y qué no se puede asumir.

## La ficha de cada conversación

| Campo | Qué poner | Naturaleza |
|---|---|---|
| Tipo de conversación | `prospecto_nuevo` · `cliente_existente` (recompra o consulta operativa) · `no_comercial` (proveedor, spam, número equivocado, personal) · `indeterminado` | inferencia, con cita |
| Etapa actual → propuesta | Código de `laboratorio.stages`, con evidencia; si cambia, a cuál y por qué | hecho o propuesta |
| Quién tiene la pelota | `esperando_al_negocio` (el lead escribió último y nadie contestó) · `esperando_al_lead` · `cerrada` | hecho |
| Horas sin respuesta del negocio | Si espera al negocio, horas desde su último mensaje | hecho |
| Situación o problema | Qué le pasa y para qué lo quiere, con sus palabras | declaración |
| Resultado buscado | Con sus palabras | declaración |
| Autoridad y decisión | Si decide solo o depende de alguien (socio, jefe, pareja) | declaración |
| Presupuesto | Monto y moneda, espontáneo o solicitado. Que no lo diga no significa cero | declaración |
| Producto o servicio de interés | Lo que mencionó | declaración |
| Preguntas | Texto literal + categoría de `laboratorio.question_categories` + ¿se respondió? | hecho |
| Objeciones | Categoría de `laboratorio.objections` + cita + ¿se resolvió? + confianza | inferencia |
| Señales de intención | Las que define el ICP: aporta contexto, pregunta concreta, da presupuesto, pide propuesta, acepta reunión, pide datos de pago | hecho o declaración |
| Señales de riesgo | Duda de confianza, comparación de precio, «lo pienso», pausa | inferencia |
| Recursos enviados | Tipo de `laboratorio.resource_types` y si se leyó | hecho |
| Agenda o reunión | Si se propuso, agendó o realizó una llamada o visita | hecho |
| Pago | Sólo «declarado en chat». Se confirma en `laboratorio.revenue_source` | declaración |
| Siguiente acción sugerida | Una sola, concreta, para una persona. Nunca se envía | propuesta |
| Faltantes y contradicciones | Lo que no se sabe y lo que no cuadra | — |
| Confianza general | alta / media / baja | — |

## Criterio de etapa

Las etapas, su orden y su evidencia de entrada están en `laboratorio.stages`. Una etapa se asigna por **lo observable** que pide su `evidence`, no por intuición. Se permiten saltos cuando la evidencia los justifica. `laboratorio.revenue_stage` nunca se asigna desde una conversación.

Etapas observables (`laboratorio.observable_stages`), que se registran solas sólo con `auto_approved: true`:
- Si el lead escribió primero, queda en `first_inbound`.
- Pasa a `first_outbound` con el primer mensaje del negocio.
- Pasa a `first_reply` cuando el lead vuelve a escribir después.
- Todas las demás se proponen.

## Catálogos

Usa sólo los de `client.config.yaml`: `objections`, `question_categories`, `resource_types`, `loss_causes`, `not_a_lead_causes`. Si nada encaja, usa `otro` con la cita literal. Cuando un `otro` se repite, `curacion-de-datos` lo propone como categoría nueva. No inventes categorías en la base.

Una pregunta puede tener más de una categoría. Al contar, se cuentan **personas únicas**, no mensajes.

## Pérdida, descarte y «no es lead»

Siempre se **propone**, con causa y cita. Aprueba `laboratorio.approver`.

| Propuesta | Causa | Cuándo |
|---|---|---|
| `no_es_lead` | `no_comercial` | Proveedor, spam, número equivocado, personal. Sale de las métricas |
| `no_es_lead` | `cliente_existente_operativa` | Ya es cliente y pregunta por algo operativo |
| `perdida` | una de `laboratorio.loss_causes` | Lo dijo explícitamente. Nunca por silencio |
| `pausa` | `pausa_solicitada` | Pidió retomarlo después. No es pérdida |
| — | sin respuesta | No se propone pérdida. Se reporta «sin respuesta desde hace N días» y lo maneja `arte-del-seguimiento` |

Si el dueño usa otros nombres («descartado», «imposible»), tradúcelos a esta tabla y confírmale cuál usaste.

## La memoria que guardas

El `resumen` debe dejar retomar la conversación mañana sin releerla:

```
(2026-11-03) Prospecto nuevo · etapa respondio (propuesta: <etapa siguiente>, confianza alta)
Situación: «<cita>». Decide: solo / con <quién>. Presupuesto: no declarado.
Preguntas: <categoría> (respondida), <categoría> (sin respuesta).
Objeción: <categoría>, abierta («<cita>»).
Recursos: <tipo> enviado el <fecha>, leído / no leído.
Pelota: esperando al negocio desde <fecha hora> (14 h).
Siguiente acción sugerida: <una acción concreta>.
Faltantes: <lo que no se sabe>.
```

La fecha entre paréntesis al inicio es la que busca `curacion-de-datos` para saber si la memoria está al día.
