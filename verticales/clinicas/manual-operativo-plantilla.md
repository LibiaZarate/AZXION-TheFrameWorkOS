# Manual Operativo — [NOMBRE DE LA CLÍNICA] · PLANTILLA

> **Este documento es el producto.** No es documentación interna: es la lógica de la clínica escrita de forma que un humano nuevo **o una IA** puedan ejecutarla igual de bien.
> **Regla de oro:** lo que no está aquí, **la IA no lo intuye. Se deriva.** La derivación es el escudo.
> **Los huecos 🕳️ no son un defecto — son la agenda literal de la sesión de extracción con el médico.**

---

## 1. Qué hace esta clínica
Especialidades, sedes, modalidades (presencial/virtual), mezcla de consulta. **Cómo adquiere pacientes de verdad** — casi nunca es lo que el dueño cree.

## 2. Qué decide esta clínica todos los días
Tabla honesta de decisiones: **qué se decide · quién lo decide hoy · con qué criterio.**
> Marca 🕳️ cada criterio que hoy es intuición. **Las 🕳️ son el sistema.** Si todo está definido, no hacía falta un AIOS.

## 3. Reglas de calificación — binarias, sin ambigüedad

### 3.1 Quién escribe (Recepción)
Carriles: **tutor/paciente activo · nuevo · médico referidor · proveedor.** No se mezclan.

### 3.2 Triage
| Regla | Condición | Acción |
|---|---|---|
| **T0** 🔴 | Bandera roja (§3.3) | **Corta el flujo. Escala. No dice nada del síntoma.** Prevalece sobre todo |
| T1 | Primera vez, sin bandera | Intake + agenda |
| T2 | Seguimiento | Agenda con regla de continuidad |
| T3 | Administrativo | Responde del catálogo |
| T4 | Duda clínica sin bandera | **No se contesta.** Ofrece cita y humano |

### 3.3 🕳️ Banderas rojas — **LAS DICTA EL MÉDICO**
**El implementador no las define. Nunca.** Hasta que exista la lista escrita, **modo conservador**: toda mención de síntoma escala sin clasificar.

### 3.4 Lógicas combinadas
T0 gana siempre. Documenta los cruces reales (referidor + urgencia, tutor conocido + paciente nuevo, etc.).

## 4. Zona gris — lo que estas reglas NO cubren
Cambio de manejo · resultados de estudios · descuentos · pacientes de otro médico de la clínica · **urgencia fuera de horario** · criterio virtual vs. presencial.

## 5. Protocolo de derivación — el escudo
| Destino | Cuándo | Ventana |
|---|---|---|
| 🔴 Médico, inmediato | Bandera roja | Ya. Push, no cola |
| Asistente | Excepción de agenda, zona gris | Horario laboral |
| Médico, diferido | Referidor · decisión no urgente | Mismo día |

**Al derivar se entrega siempre:** quién escribe · qué paciente · qué pidió **textual** · qué ya se respondió · por qué se escala.

## 6. Definición de terminado
Solo un estado terminal del embudo cierra un caso. **"Le contesté" no es terminado.**

## 7. Qué hacer cuando algo se rompe
Falla · quién se entera · qué se hace. Incluye siempre: **bandera roja no escalada = incidente de máxima prioridad**, con auditoría del caso completo.

## 8. 🕳️ Huecos conocidos — lo que el dueño todavía no sabe de sí mismo
**Esta sección es el valor del documento.** Checklist mínimo a cerrar con el médico:

1. Banderas rojas *(crítico — bloquea el triage clasificado)*
2. Reglas de agenda: duración por tipo · sobreagenda · buffer · qué horario es de cuál sede
3. Criterio de asignación de sede
4. Regla de continuidad del seguimiento
5. **Urgencia fuera de horario** *(bloquea el Go Live 24/7)*
6. Política de no-show
7. Excepciones de precio
8. Lógica del expediente clínico: qué campos son obligatorios y cuáles decide él
9. **Lista de médicos referidores** — el canal #1 que nadie tiene escrito
10. Qué NO quiere que el agente diga jamás, **en sus palabras**
11. Baseline real vs. su percepción

## 9. Trazabilidad
Qué sección salió de qué fuente (call, sesión, decisión) y con qué fecha.
