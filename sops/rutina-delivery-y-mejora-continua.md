# Rutina de delivery y mejora continua por cliente

Este SOP convierte una venta en una instancia operable del framework. La regla es simple: ningún cliente entra a producción con lógica implícita, datos sin dueño o cambios sin rollback.

## Roles

| Rol | Responsabilidad principal | Decide |
|---|---|---|
| Libia · arquitecta | Descubrimiento, lógica de negocio, prioridad económica, aprobación de aceptación y salida | Qué debe hacer el sistema y qué significa “correcto” |
| JP · ingeniería | Fork, configuración, integraciones, Supabase, agentes, pruebas, observabilidad y correcciones | Cómo se implementa de forma segura |
| Cliente · dueño del proceso | Responde el formulario, valida lenguaje y excepciones, prueba escenarios y aprueba | Si la representación refleja su operación real |
| Guardians · monitoreo | Revisa calidad, errores, deriva, latencia, cobertura y regresiones | Abrir incidente, pausar automatización o escalar a humano |

La decisión de negocio permanece con Libia y el cliente. La decisión técnica permanece con JP. Ningún agente despliega, cambia reglas sensibles o envía mensajes de riesgo sin aprobación humana.

## Estado único de la instancia

Cada cliente tiene una rama y una carpeta de instancia. El tablero se mueve solo cuando existe la evidencia de salida:

`DESCUBRIMIENTO → DISEÑO → CONSTRUCCIÓN → VALIDACIÓN → PILOTO → PRODUCCIÓN → KAIZEN`

En cada cambio de estado se registran: responsable, fecha, versión, evidencia, riesgos abiertos y rollback.

## Fase 0 · Preparación comercial

**Libia** confirma alcance, resultado económico, vertical, canales, modalidad Consulting o Business, responsables y límites. No promete una integración que no haya sido revisada.

**Salida:** contrato o alcance aprobado, contacto técnico del cliente, acceso autorizado y fecha de kickoff.

## Fase 1 · Formulario y descubrimiento sistémico

El cliente llena el formulario antes del kickoff. Las respuestas se clasifican como `confirmada`, `inferida`, `contradictoria`, `faltante` o `no_medible`.

Libia dirige una sesión de 60–90 minutos para resolver, como mínimo:

- cómo gana dinero y cuál es el evento real de revenue;
- oferta, ICP, excepciones, objeciones y autoridad de aprobación;
- recorrido desde marketing hasta venta, servicio y seguimiento;
- herramientas, fuentes autoritativas, IDs, histórico y datos sensibles;
- métricas, denominadores, ventanas, cobertura y decisiones que habilitan;
- quién usa el sistema, cuánto trabajo manual acepta y qué entrenamiento necesita.

**No se construye todavía** si la estrella polar, el revenue event, la restricción dominante o el dueño de cada fuente siguen desconocidos.

**Salida:** `client.config.yaml` completo, mapa del proceso actual, matriz de decisiones humano–IA, fuentes autoritativas, riesgos y criterios de aceptación iniciales.

## Fase 2 · Fork, aislamiento e infraestructura

**JP** ejecuta, en este orden:

1. Crea el repositorio privado del cliente desde el framework aprobado y conserva el vínculo con la versión base.
2. Configura secretos fuera del repositorio y verifica permisos mínimos.
3. Crea el proyecto Supabase aislado, aplica migraciones desde cero y activa RLS.
4. Declara fuentes, integraciones, propietarios, rate limits, retención y plan de contingencia.
5. Conecta eventos de entrada, ledger append-only, reconciliación, cuarentena y logs.
6. Ejecuta el validador del framework y las pruebas de contrato.

**Evidencia obligatoria:** commit de instancia, resultado de migración limpia, prueba de RLS, prueba de idempotencia, inventario de secretos sin valores y reporte de fuentes conectadas.

## Fase 3 · Diseño de lógica y skills

**Libia** documenta la lógica del cliente en lenguaje de negocio: qué activa una acción, qué contexto necesita, qué respuesta es correcta, qué excepciones existen y cuándo debe pasar a humano.

**JP** convierte esa lógica en skills versionadas con:

- propósito y alcance;
- entradas y salidas estructuradas;
- fuentes permitidas;
- reglas no negociables y guardrails;
- ejemplos positivos, negativos y casos límite;
- evals reproducibles;
- fallback humano y registro de decisión.

Cada skill debe responder: “¿cómo sé que funcionó?” Si no puede responderlo, sigue en diseño.

## Fase 4 · Construcción por recorrido prioritario

Se implementa primero un solo recorrido de alto valor, por ejemplo:

`lead entra → se identifica → se califica → se asigna → se responde → se registra → se mide → se da seguimiento`

JP construye por cortes verticales, no por herramientas aisladas. Cada corte incluye evento, almacenamiento, skill, interfaz, métrica, log y recuperación ante error.

**Libia revisa diariamente** la representación de la lógica, las decisiones y el lenguaje. No valida detalles de código; valida que el sistema haga lo que el negocio necesita.

## Fase 5 · Validación interna antes del cliente

JP corre una matriz de pruebas con datos sintéticos y casos anonimizados:

- camino feliz;
- dato faltante, duplicado, tardío o contradictorio;
- objeción frecuente y excepción comercial;
- integración caída o respuesta lenta;
- intento de acción no autorizada;
- recuperación después de reintento;
- cálculo de métrica sin cobertura suficiente;
- regresión contra la versión anterior.

Libia revisa 10–20 ejemplos representativos y firma la definición de “correcto”. Los errores se clasifican como bug, hueco de contexto, error de skill, problema de datos o decisión pendiente.

## Fase 6 · Tres rondas máximas de feedback

El cliente no recibe cambios sueltos. Recibe una versión demostrable, un tablero de observaciones y una fecha límite.

### Ronda 1 · Fidelidad

Se valida si el sistema entendió el negocio, el tono, las reglas, las excepciones y el recorrido. El cliente marca cada punto como `correcto`, `incorrecto` o `falta contexto`.

### Ronda 2 · Operación

Se prueba con escenarios reales: volumen, handoffs, tiempos, tablero, trazabilidad y uso por el equipo. Se corrigen los defectos priorizados; no se agregan deseos nuevos sin reestimar alcance.

### Ronda 3 · Aceptación

Se ejecuta el checklist final, se revisan métricas de calidad y se firma aceptación o una lista explícita de pendientes bloqueantes. Si no hay aceptación, no se llama producción.

**Regla:** después de la tercera ronda, lo nuevo entra a backlog de Kaizen. Solo un defecto bloqueante de aceptación reabre la ronda.

## Fase 7 · Piloto y salida a producción

El piloto corre con tráfico controlado, duración definida y control humano. Antes de activar se comprueba:

- configuración de instancia válida;
- contratos de métricas con fuente y cobertura;
- datos reconciliados y cuarentena visible;
- aceptación del cliente;
- rollback probado;
- alertas y responsables activos;
- capacitación grabada y manual entregado.

JP despliega. Libia aprueba el cambio. El cliente confirma que el equipo sabe operar el sistema. La versión y el momento de salida quedan registrados.

## Fase 8 · Monitoreo de Guardians

Los Guardians no “mejoran” a ciegas. Observan, clasifican y proponen. Cada ciclo revisa:

1. **Salud técnica:** errores, latencia, disponibilidad, colas y fallos de integración.
2. **Calidad de datos:** cobertura, completitud, consistencia, frescura, unicidad y lineage.
3. **Calidad de inteligencia:** exactitud de clasificación, cumplimiento de skill, citas a fuente, tono, escalamiento y alucinaciones.
4. **Resultado de negocio:** conversión por etapa, tiempo de respuesta, revenue event, valor expuesto y costo operativo.
5. **Adopción:** uso real, campos completos, overrides humanos y tareas manuales excedidas.

Ante una anomalía, el Guardian abre un incidente con evidencia. Puede marcar `observar`, `reintentar`, `cuarentena`, `pausar` o `escalar`; no cambia la lógica de producción por sí solo.

## Rutina de JP

**Diario, 30–45 min:** revisar alertas, errores nuevos, datos en cuarentena, integraciones, métricas de cobertura y deuda de despliegue; resolver P0/P1; dejar bitácora.

**Dos veces por semana, 60 min:** revisar conversaciones y outputs muestreados, comparar contra evals, actualizar casos límite y preparar cambios pequeños con aceptación y rollback.

**Semanal, 90 min con Libia:** Monday Decision Brief, restricción dominante, valor expuesto, una sola variable primaria, experimento o corrección, dueño y guardrails.

**Después de cada release:** smoke test, revisión de logs, comparación contra baseline a 24 horas y confirmación de rollback.

**Mensual:** revisión de permisos, costos, retención, RLS, contratos de fuentes, skills obsoletas y versión base del framework.

## Rutina de Libia

**Antes de construir:** decide qué problema económico importa, qué queda fuera y qué significa “10/10”.

**Durante construcción:** revisa la lógica y ejemplos; resuelve contradicciones del cliente; evita convertir cada comentario en una nueva feature.

**Durante feedback:** protege el alcance, fuerza ejemplos concretos y obtiene una decisión del cliente por ronda.

**En producción:** revisa el brief semanal, decide qué se escala, qué se revierte y qué queda no concluyente; aprueba cambios de oferta, reglas, mensajes sensibles y despliegues.

**Cada cierre:** propaga aprendizajes al cliente, a la vertical o al core según su alcance; actualiza estado y deja una decisión trazable.

## Rutina del cliente

El cliente entrega contexto y ejemplos, responde dudas dentro del SLA, prueba escenarios acordados, capacita a su equipo con el material entregado, reporta incidentes con evidencia y aprueba cada ronda. No se le pide “revisar todo”; se le pide decidir sobre una lista concreta de casos.

## Definición de 10/10

Una instancia está en 10/10 cuando el recorrido prioritario funciona de punta a punta, los outputs pasan las evals acordadas, los datos tienen cobertura declarada, cada acción crítica tiene guardrail y rollback, el equipo sabe operarla, las métricas se pueden explicar y el loop de mejora ya tiene responsable, cadencia y backlog.

## No-fallo: respuesta ante incidentes

- **P0:** riesgo de dinero, datos, privacidad o acción peligrosa. Pausar automatización, preservar evidencia, avisar a Libia y corregir antes de reactivar.
- **P1:** recorrido prioritario roto o métrica inválida. Activar fallback humano, abrir issue y resolver antes del siguiente ciclo.
- **P2:** degradación sin bloqueo. Programar corrección con owner y fecha.
- **P3:** mejora o deuda. Entra al backlog de Kaizen.

Un incidente cerrado exige causa, impacto, evidencia, corrección, prueba de no regresión y guardrail nuevo si aplica. Si el mismo defecto aparece dos veces, deja de ser un caso aislado: se convierte en una compuerta o eval permanente.
