# AZXION — The Framework OS

> **Framework para instalar sistemas adaptativos de inteligencia comercial dentro de negocios.**
> No vende un chatbot, un CRM ni un dashboard. Convierte la lógica dispersa del negocio en contexto, decisiones, eventos, métricas y ciclos de mejora que una IA puede asistir sin reemplazar el criterio humano.

Este repositorio es la **plantilla maestra para clientes de AZXION**. Cada cliente obtiene una instancia privada e independiente creada desde este framework. La instancia conserva la lógica, infraestructura y datos de ese negocio; los aprendizajes generalizables regresan al framework o a su vertical.

---

## La transformación

### Antes

- Marketing, ventas y producto operan con versiones distintas de la realidad.
- Los leads pierden contexto al pasar entre anuncios, chats, CRM y vendedores.
- El seguimiento depende de memoria, persecución y trabajo manual.
- El founder ve actividad, pero no sabe dónde se está perdiendo valor.
- La empresa compra herramientas sin saber qué restricción debe resolver.
- Los cambios en copy, campañas o secuencias se improvisan y no generan aprendizaje acumulable.

### Después

- Cada oportunidad conserva origen, conversación, intención, responsable, etapa y siguiente paso.
- El negocio puede reconstruir qué ocurrió desde el primer touchpoint hasta el resultado económico.
- Las métricas declaran su fuente, cobertura y límites; cuando falta evidencia, dicen `no medible`.
- El sistema identifica la restricción comercial dominante y el valor expuesto.
- La IA recomienda intervenciones explicables; una persona aprueba las decisiones sensibles.
- Cada cambio se trata como un experimento versionado, medido y reversible.
- Los resultados actualizan SOP, reglas y memoria mediante KAIZEN.

> **Un CRM dice dónde está el lead. Este framework ayuda a entender por qué está ahí, cuánto valor está en riesgo y qué variable conviene cambiar.**

---

## Las cinco preguntas que debe responder toda instancia

1. ¿Qué está ocurriendo ahora?
2. ¿Dónde se está perdiendo más valor?
3. ¿Qué evidencia explica esa restricción?
4. ¿Qué variable controlable conviene modificar?
5. ¿El cambio produjo el resultado esperado sin romper los guardrails?

Si una implementación no puede responderlas con evidencia, todavía no es un sistema inteligente: es una colección de herramientas.

---

## Arquitectura del framework

```text
CONTEXTO + DATA
        ↓
MODELO DEL NEGOCIO + LEDGER DE EVENTOS
        ↓
INTELIGENCIA Y OBSERVABILIDAD
        ↓
DECISIÓN HUMANA O ASISTIDA
        ↓
OPERACIÓN Y ORQUESTACIÓN
        ↓
RESULTADO → EXPERIMENTO → KAIZEN
        ↺
```

| Componente | Responsabilidad |
|---|---|
| `CLAUDE.md` | Constitución breve de la instancia |
| `client.config.yaml` | Declaración del negocio, estrella polar, módulos y gobernanza |
| `metodo/` | Cuatro naturalezas, ciclo del dato y loop de construcción |
| `dominios/` | Lógica transversal de marketing, ventas, producto y customer success |
| `contexto/` | Reglas, ICP, oferta, vocabulario y decisiones vigentes |
| `data/` | Eventos y evidencia acumulada; los datos sensibles no se versionan |
| `inteligencia/` | Diagnósticos generados desde contexto + data |
| `procesos/` | Operación humana y automatizada por área |
| `metricas/` | Contratos: fórmula, fuente, decisión, cobertura y límites |
| `experimentos/` | Hipótesis, variable, guardrails, resultado y decisión |
| `integraciones/` | Contratos de lectura, escritura, autenticación y reconciliación |
| `workers/` | Responsabilidades de ingesta, curación, cálculo y alertas |
| `skills/` | Flujos guiados de instalación, diagnóstico, KAIZEN y laboratorio comercial (rutina diaria, curación, arquitecto, seguimiento, inteligencia de negocio, vigía, voz del negocio) y el contrato de rutinas |
| `agente-base/` | Agente de ventas listo para copiar: motor probado y `negocio/` por llenar. Se usa con `skills/crear-agente` |
| `onboarding/` | Preguntas que extraen la lógica del founder y su equipo |
| `infraestructura/` | Esquemas, migraciones y aislamiento por cliente |
| `verticales/` | Reglas generalizables por industria, nunca datos de un cliente |
| `sops/` | Seguridad, confianza, prompts, adopción y operación |

---

## Cómo nace un cliente

1. Crear un repositorio privado desde esta plantilla; **no usar una rama por cliente**.
2. Ejecutar [`skills/instalar-sistema-cliente/SKILL.md`](skills/instalar-sistema-cliente/SKILL.md).
3. Completar [`onboarding/descubrimiento-sistemico.md`](onboarding/descubrimiento-sistemico.md) con founder y responsables.
4. Configurar [`client.config.yaml`](client.config.yaml) sin inventar información faltante.
5. Mapear el flujo real y su primera restricción antes de diseñar el ideal.
6. Seleccionar únicamente las integraciones necesarias para observar e intervenir esa restricción.
7. Definir eventos, métricas, decisiones, aprobaciones y criterios de aceptación.
8. Implementar por niveles: observable → diagnóstico → decisional → adaptativo.
9. Validar datos, seguridad, reglas y recorrido end-to-end antes de producción.
10. Operar el laboratorio semanal mediante [`skills/operar-kaizen-comercial/SKILL.md`](skills/operar-kaizen-comercial/SKILL.md).
11. Si el negocio vende por conversaciones, activar el laboratorio comercial con [`skills/laboratorio-conversacional-diario/INSTALAR.md`](skills/laboratorio-conversacional-diario/INSTALAR.md). Lee Zernio, guarda en Supabase y entrega cada día el reporte, el diagnóstico y los seguimientos. Los tableros y KPIs (Tableau, Looker Studio, Metabase o HTML) salen de [`skills/inteligencia-de-negocio/`](skills/inteligencia-de-negocio/SKILL.md).

---

## Los cuatro niveles de madurez

| Nivel | Capacidad | Compuerta |
|---|---|---|
| 1 · Observable | Eventos, pipeline y métricas confiables | Fuentes reconciliadas y cobertura declarada **por rama de captura**, no promediada |
| 2 · Diagnóstico | Restricción, latencia y valor perdido | Definiciones económicas y comerciales aprobadas |
| 3 · Decisional | Recomendación explicable y priorizada | Evidencia, confianza, dueño y guardrails |
| 4 · Adaptativo | Cambio aprobado, medido, reversible y aprendido | Experimento versionado + rollback + KAIZEN |

**No se construye el nivel 4 sobre un nivel 1 poco confiable.** Automatizar incertidumbre no crea inteligencia; crea inestabilidad.

---

## Beneficios para el cliente

La lista completa y su traducción a resultados está en [`docs/beneficios-transformacion.md`](docs/beneficios-transformacion.md). En síntesis:

- Menos oportunidades perdidas por falta de respuesta, contexto o seguimiento.
- Trazabilidad entre marketing, conversación, ventas y revenue.
- Menor dependencia operativa del founder.
- Priorización por valor y urgencia, no solo por volumen.
- Claridad sobre la restricción que debe atenderse cada semana.
- Métricas auditables y decisiones con límites explícitos.
- IA con criterio: automática en lo reversible, asistida en lo ambiguo y humana en lo sensible.
- Experimentación controlada para mejorar anuncios, copy, secuencias, handoffs y follow-ups.
- Infraestructura, documentación y conocimiento que permanecen en el negocio.
- Un sistema que deja de repetir errores ya encontrados.

---

## Reglas que no se negocian

1. **No se automatiza lo que no está documentado.**
2. **No se muestra una métrica sin fuente y definición.**
3. **No se afirma causalidad cuando solo existe correlación.**
4. **No se modifica más de una variable principal por experimento salvo incidente.**
5. **No se entrega una decisión sensible a la IA sin autoridad explícita.**
6. **No se mezclan datos, secretos ni infraestructura entre clientes.**
7. **No se da un cambio por bueno hasta verificarlo contra ejecución real.**
8. **Cada error relevante se convierte en guardrail y prueba de regresión.**
9. **La captura nunca depende de una decisión de negocio.** Un evento se registra
   aunque el negocio todavía no haya decidido que hay una oportunidad. Un gate
   comercial que bloquea el guardado produce ejecuciones exitosas sin datos.
10. **Un valor sin confianza declarada no entra.** Contar oportunidades y contar
    dinero dan conclusiones opuestas.
11. **Toda intervención medible se despliega con brazo de control instrumentado.**
    Sin control no hay efecto atribuible, solo un "antes y después" con todo cambiado.
12. **Lo construido y no desplegado vale cero, y se reporta con días.**

---

## Promoción del aprendizaje

```text
Instancia del cliente
        ↓
¿Solo aplica al cliente? → permanece en su repo
¿Aplica a la industria?  → sube al vertical
¿Aplica a todo negocio?  → sube al core
```

Se promueve **el aprendizaje, no solo el código**: una regla comercial que se
repite en dos instancias sube al vertical; la que se repite en dos verticales
sube al core, siempre anonimizada y sin datos del cliente que la produjo.

La entrega construye el producto, pero una instancia nunca contamina a otra.
**Es lo que hace que el cliente número diez arranque mejor que el primero.**

---

Framework de AZXION. **Complejidad interna suficiente para producir claridad externa.**
