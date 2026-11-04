---
name: curacion-de-datos
description: "Auditoría y curación de la base comercial de cualquier instancia en Supabase. Comprueba que cada conversación de Zernio quedó registrada y que cada lead tiene identidad, tipo, etapa con evidencia, recursos, seguimientos, etiquetas y memoria al día, sin duplicados ni categorías fuera del catálogo. Entrega un semáforo y la lista exacta de qué corregir. Úsala SIEMPRE antes de un reporte o diagnóstico, después de cada corrida de laboratorio-conversacional-diario, y cuando el dueño pregunte «¿están bien los datos?», «¿por qué no cuadra este número?», «¿falta alguien?» o «limpia la base». Nunca borra: corrige con eventos compensatorios o propone."
---

# Curación de datos

> Una acción que no se registró no puede usarse para diagnosticar el negocio. Y un dato sucio produce un diagnóstico peor que no tener ninguno.

Es el control de calidad del laboratorio. Corre **después** de que la rutina diaria guarda y **antes** de que alguien (reporte, arquitecto, seguimiento) use los datos.

Lee de `client.config.yaml`: `laboratorio` (esquema, canales, teléfono, catálogos) y `quality_gates.minimum_metric_coverage`.

## Reglas

- Cumple [../CONTRATO-DE-RUTINAS.md](../CONTRATO-DE-RUTINAS.md). Cada hallazgo con ID (`COB-<canal>`, `DUP-…`, `APR-…`, `EVI-<lead_corto>`, `CAT-<categoría>`); lo que sigue igual que ayer va en una línea. Su sección del log va dentro del de `laboratorio-diario` cuando corre ahí, o en `curacion-de-datos.md` si corre sola.

- **Nunca borra ni edita el historial.** `evento_comercial` es append-only. Un error se corrige con un evento compensatorio (`compensa_evento_id`). Un dato dudoso se propone en `decision_comercial`.
- Sólo repara sola lo **mecánico, sin juicio**: volver a leer de Zernio una conversación que faltó, registrar un hecho que la fuente confirma y no se guardó, actualizar una memoria vacía. Lo que requiera interpretar (etapa, tipo, causa, fusionar personas) se propone.
- Cada hallazgo lleva qué es, cuántos, ejemplos (`lead_id` abreviado) y qué se hizo o qué se propone.

## Las verificaciones

Consultas en [references/verificaciones.md](references/verificaciones.md). Se corren todas, en orden:

| # | Dimensión | Qué verifica | Si falla |
|---|---|---|---|
| 1 | Cobertura | Cada conversación con actividad en Zernio tiene sus mensajes en Supabase, por canal | Leer y registrar las faltantes |
| 2 | Unicidad | Sin mensajes duplicados, sin llaves sin normalizar, sin personas repetidas | Mensajes: reportar. Personas: proponer revisión, nunca fusionar sola |
| 3 | Integridad | Cada lead tiene identidad, contacto y conversación | Completar lo mecánico |
| 4 | Clasificación | Cada lead con respuesta tiene su tipo de conversación | Clasificar en la próxima corrida |
| 5 | Evidencia | Cada evento con etapa tiene `evidencia_ref`; cada inferencia tiene cita y confianza | Compensar y volver a proponer |
| 6 | Catálogo | Categorías y causas dentro de los catálogos de `laboratorio`, y etapas dentro de `stages` | Reclasificar con compensación. Si un `otro` se repite, proponer categoría nueva |
| 7 | Recursos | Cada saliente con adjunto o enlace del negocio tiene su `recurso_enviado` | Registrar |
| 8 | Seguimientos | Cada saliente después de un silencio tiene su `seguimiento_enviado` con `fup_numero` | Registrar |
| 9 | Memoria | Cada lead con actividad tiene `resumen` con la fecha de esa actividad | Reescribir |
| 10 | Frescura | Propuestas pendientes de más de 3 días, próximas acciones vencidas | Ponerlas arriba en el reporte |
| 11 | Consistencia | Fechas imposibles, pérdidas que volvieron a escribir sin reactivación, pago sin propuesta | Revisión humana |
| 12 | Etiquetas | Si Zernio expone etiquetas de contacto, cada una registrada como `etiqueta_asignada` | Registrar. Si no las trae: «etiquetas no disponibles en la fuente» |

## Veredicto

Con `umbral = quality_gates.minimum_metric_coverage`:

- **🟢 aprobado**: todo en orden.
- **🟡 aprobado con incidencias**: cobertura ≥ umbral y los hallazgos no cambian las cifras.
- **🟠 requiere revisión humana**: contradicciones o posibles personas duplicadas.
- **🔴 no medible**: cobertura < umbral, o eventos sin evidencia en una etapa clave. El reporte lo dice primero y el arquitecto no concluye.

La cobertura se evalúa **por canal**, no promediada: un canal puede estar en 100% y otro en 5% (`quality_gates.coverage_evaluated_by_segment`).

Guarda cada dimensión en `data_quality_observation` (`segmento` = plataforma, con `universo_esperado` y `universo_observado`). Así la calidad también tiene historial.

## Salida para el dueño

```
Calidad de los datos: 🟡 aprobado con incidencias
• Sin cambios: DUP-4c1e-9a07 · posible persona repetida · desde 1/11 · 4 días
• WhatsApp: 33 de 34 conversaciones de ayer registradas; faltaba 1 y ya se guardó. Instagram: 12 de 12.
• 2 recursos enviados no estaban registrados. Ya quedaron.
• 4 propuestas de etapa llevan más de 3 días sin aprobar: el embudo se ve más corto de lo que es.
• Posible persona repetida: mismo nombre con dos números. ¿Es la misma? (no se fusionó)
```
