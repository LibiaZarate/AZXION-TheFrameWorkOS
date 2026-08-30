# Cómo se instala este AIOS en una clínica nueva

> El objetivo de este vertical: que la clínica #2 no arranque de cero.

## Qué se hereda y qué se extrae

| Se hereda tal cual ✅ | Se extrae de esta clínica 🔍 |
|---|---|
| `linea-roja-clinica.md` | Sus banderas rojas, dictadas por el médico |
| `modelo-datos-pediatrico.md` | Su catálogo de servicios y precios |
| `embudo-clinico.md` | Sus reglas de agenda |
| `manual-operativo-plantilla.md` | Su política de urgencia fuera de horario |
| `prompt-recepcion-triage.md` | Su lista de referidores |
| `metodo/` · `sops/` · `estructura/` | Su definición de terminado |

**Lo heredado es ~70% del sistema. Lo extraído es el 100% del valor.**

## Los pasos

**1 · Fork y limpieza.** Se conservan `vertical-clinicas/`, `metodo/`, `estructura/`, `sops/`. Se vacían `contexto/`, `procesos/`, `data/`, `inteligencia/`, `memoria/`.

**2 · Auditoría del flujo real.** Se mapea lo que se hace **hoy**, no el proceso ideal: quién contesta, con qué número, en qué horario, cuántos saltos hay entre el primer mensaje y la cita, y **dónde se fuga**.

> El hallazgo más frecuente: **el embudo no se cae al agendar, se cae en los saltos**. Cada vez que el paciente tiene que volver a escribir a otro número o repetir su historia, se pierde una parte. Búscalo primero.

**3 · Sesión de extracción con el médico.** Se llena `manual-operativo-plantilla.md`. **Las banderas rojas salen de su boca, literales.** Hasta entonces, modo conservador.

**4 · Fase 1 — recepción, triage conservador y medición.** Entrega valor con el Manual incompleto y produce el **baseline real**.

**5 · Fases 2 y 3 — agenda, confirmación, seguimientos, referidores.** **Bloqueadas** hasta que existan las reglas escritas: sin ellas la IA intuiría, y eso está prohibido.

**6 · Promoción.** Lo que se aprendió aquí y sirve para cualquier clínica, **sube a `vertical-clinicas/`**. El vertical mejora con cada instalación.

## Compuertas que no se saltan

| Compuerta | Regla |
|---|---|
| 🔴 Banderas rojas sin dictar | Modo conservador. No hay triage clasificado |
| 🔴 Urgencia fuera de horario sin definir | **No hay Go Live 24/7.** El sistema es 24/7; el equipo no |
| 🔴 Reglas de agenda sin escribir | El agente no agenda solo |
| 🔴 Propiedad del número sin verificar | **No se promete fecha de migración** |
| 🔴 Repositorio público | No se sube ni la lógica de la clínica ni este framework |

## La regla de oro, otra vez

**Lo que no está en el Manual, la IA no lo intuye. Se deriva a un humano.**

El motivo es comercial, no técnico: **si la IA intuye mal, el dueño le atribuye el error al implementador** — no a que su propia lógica de negocio nunca existió. **La derivación es el escudo.**
