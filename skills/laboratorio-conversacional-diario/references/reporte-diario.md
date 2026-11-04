# El reporte del día

El dueño lo lee en el celular, en cinco minutos, y sabe qué hacer hoy. Lo urgente va arriba y el detalle abajo. Lenguaje normal: nada de SQL ni nombres de tablas. Las etapas se nombran con su `label` de `laboratorio.stages`, no con su código.

## Estructura

```
📊 Laboratorio comercial · [negocio] · [día, fecha] (00:00–23:59, zona del negocio)

1. EN UNA MIRADA
Conversaciones con actividad: N (nuevas: N · ya existentes: N) · por canal: WhatsApp N · Instagram N
Respondieron: N · Esperando respuesta del negocio: N · Sin respuesta del lead: N
Propuestas enviadas: N · Reuniones agendadas: N · Pagos declarados en chat: N (sin confirmar)
No eran leads: N

2. LO URGENTE HOY: escribieron y nadie les contestó
(de más a menos horas de espera; sólo los nuevos o los que empeoraron)
• ESP-3f2a91c0 · [Nombre] (…[últimos 4]) · espera hace 14 h · preguntó: «…» · etapa: …
  → Sugerencia: …

2a. SIN CAMBIOS (una línea cada uno)
• ESP-7b10e2d4 · [Nombre] sigue esperando · desde 2/11 · 3 días 🔴
• APR-91aa03f1-propuesta · sin aprobar · desde 1/11 · 4 días
(Cerrados desde ayer: ESP-c0de1234 contestado.)
(Si no hay nadie: «Nadie espera respuesta. 👌»)

2b. REGISTRO DEL DÍA (acción → cantidad → resultado)
Mensajes recibidos: N · enviados: N
Seguimientos: N (FUP1 N · FUP2 N · FUP3+ N) → con respuesta: N
Recursos enviados: N (por tipo) → leídos: N
Avances de etapa: N (por etapa)
Objeciones: N en N personas (por categoría)
Preguntas: N en N personas (por categoría) → sin responder: N
Reuniones: propuestas N · agendadas N · realizadas N (si el negocio las usa)
Pagos declarados: N (sin confirmar en la fuente de pagos)

3. DÓNDE SE ESTÁ ATORANDO (diagnóstico corto del arquitecto)
• Etapa con más gente detenida: … (N; la mitad lleva más de 3 días sin moverse)
• Tiempo de primera respuesta: mediana X h (n = N)
• Objeción más frecuente: … (N personas): «cita»
• Pregunta más repetida: … (N personas): «cita»
• Contra los últimos 7 días: … (o «muestra insuficiente para comparar»)

4. CADA CONVERSACIÓN
[Nombre] (…1234) · canal · tipo · etapa → propuesta (confianza)
  Ayer: …
  Preguntas: … ✔ respondida · … ✘ sin respuesta
  Objeción: … (abierta / resuelta): «cita»
  Recurso: … enviado, leído / no leído
  Pelota: esperando al negocio (14 h) / al lead
  Siguiente acción: …

5. SEGUIMIENTOS DE HOY (de arte-del-seguimiento)
[lista priorizada con el mensaje sugerido]

6. PARA TU APROBACIÓN
1) [Nombre] → [etapa] · evidencia: «…» · confianza alta
2) [Nombre] → no es lead (proveedor) · «…»
3) [Nombre] → pérdida · causa: … · «…»
Responde «apruebo todo», «apruebo 1 y 3» o corrige la que no esté bien.

7. CALIDAD DEL DATO (de curacion-de-datos)
🟢/🟡/🟠/🔴 · cobertura N de N · incidencias y qué se hizo
[Modo observación: nada se guardó en la base.]

8. UNA OBSERVACIÓN Y UNA PREGUNTA
Observación (hipótesis, no causa): …
Pregunta para ti: …
```

## Reglas del reporte

- Cumple [../../CONTRATO-DE-RUTINAS.md](../../CONTRATO-DE-RUTINAS.md). Cada hallazgo lleva su ID; antes de escribir se compara con el log de ayer. Lo que no cambió va en **2a** en una línea, y no se repite completo en las secciones 4 a 6. Al tercer día seguido, comprobado de nuevo en la fuente, sube a 🔴 y pasa arriba de todo.
- Si el vigía de hoy trae 🔴, su línea va antes de la sección 1.

- Si un número no se puede calcular, escribe «no medible» y por qué. Nunca lo rellenes.
- Si la calidad es 🔴, el reporte **empieza** con eso y la sección 3 no saca conclusiones.
- Pagos y pedidos mencionados en el chat siempre dicen «declarado, sin confirmar».
- Si hay más de 25 conversaciones con actividad, la sección 4 muestra completas las que cambiaron de etapa, tienen objeción o esperan al negocio. Las demás van en una línea cada una.
- La versión que se guarda en el repo (`inteligencia/diario/AAAA-MM-DD.md`) va **sin nombres, teléfonos ni citas**: sólo números, categorías y `lead_id` abreviados.
