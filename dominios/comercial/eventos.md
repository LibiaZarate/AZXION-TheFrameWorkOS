# Catálogo base de eventos comerciales

Los nombres son una ontología inicial, no las etapas obligatorias del cliente. Cada instancia selecciona y extiende los eventos sin cambiar su significado histórico.

| Evento | Significado mínimo |
|---|---|
| `touchpoint_created` | Una persona estuvo expuesta o interactuó con una fuente identificable |
| `lead_created` | Existe identidad contactable y consentimiento/base válida según el canal |
| `message_received` | Mensaje recibido y confirmado por la fuente |
| `message_delivered` | Mensaje saliente entregado, no solo aceptado por la plataforma |
| `human_reply_detected` | Respuesta humana; excluye automatizaciones y ecos |
| `opportunity_created` | Existe problema u objetivo que merece seguimiento comercial |
| `opportunity_qualified` | Cumple los criterios aprobados de la instancia |
| `handoff_requested` | La lógica determinó que otra persona debe intervenir |
| `owner_assigned` | Un responsable aceptó la oportunidad |
| `followup_due` | La próxima acción alcanzó su fecha |
| `followup_sent` | Seguimiento entregado y vinculado con su regla/versión |
| `appointment_booked` | Existe evento verificable de agenda |
| `appointment_completed` | La reunión ocurrió |
| `proposal_sent` | La propuesta fue entregada y versionada |
| `revenue_committed` | Ocurrió el evento económico acordado: anticipo, contrato o pago |
| `deal_won` | La oportunidad se declara ganada según la definición aprobada |
| `deal_lost` | Se declara perdida con etapa, causa y responsable conservados |
| `opportunity_reactivated` | Una oportunidad perdida o pausada vuelve al flujo activo |
| `delivery_started` | Comienza la promesa posterior a venta |
| `outcome_verified` | Existe evidencia de resultado aceptada |

## Campos mínimos de un evento

- `id`
- `event_type`
- `occurred_at`
- `subject_type` y `subject_id`
- `actor_type` y `actor_id` cuando aplique
- `source_system`
- `source_event_id` para idempotencia
- `previous_state` y `new_state` cuando aplique
- `evidence_reference`
- `rule_version`
- `metadata`

## Reglas

- Los eventos son append-only.
- Una corrección genera un evento compensatorio; no borra el original.
- El pipeline actual se deriva del último evento válido.
- Si una plataforma no confirma entrega, no se registra `message_delivered`.
- Inferencias y hechos usan campos distintos.
