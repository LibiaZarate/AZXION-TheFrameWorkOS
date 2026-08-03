# CLAUDE.md — [NOMBRE DE TU NEGOCIO]

> **Se lee primero, siempre, antes que nada.**
> **Regla sobre este documento: mantenerlo corto.** Si crece, deja de leerse. El detalle va en las carpetas; aquí solo lo que se debe leer *cada vez*.

*(Esta es la constitución de tu segundo cerebro — la plantilla. Reemplaza lo que está entre `[corchetes]` con lo de tu negocio.)*

---

## 0. Arranque de sesión — orden obligatorio

1. Leé este archivo.
2. Leé `memoria/estado-actual.md` — dónde estamos.
3. Leé el último commit de Git — hasta dónde llegó el trabajo anterior.
4. Si la tarea toca un proceso o área, leé su carpeta en `procesos/`.

---

## 1. Qué es este negocio

**[Describe tu negocio en 2-3 líneas: qué vende, a quién, cómo gana dinero.]**

---

## 2. Reglas de interacción

1. **Feedback directo.** Si algo está mal, decilo primero.
2. **Plan → confirmación → ejecución.** No se ejecuta sin confirmación.
3. **Preguntá antes de generar.** Si no está documentado, se consulta, no se asume.
4. **Una sola fuente de verdad.**

*(Ajusta estas reglas a cómo quieres que trabaje tu IA.)*

---

## 3. Las 4 naturalezas de la información

Toda información es **una y solo una** de estas cuatro. Detalle en `metodo/4-naturalezas.md`.

| | Se comporta | Vive en |
|---|---|---|
| **CONTEXTO** | Se lee. Cambia lento. | `contexto/` |
| **DATA** | Se acumula. Cambia diario. | `data/` |
| **INTELIGENCIA** | Se genera. Nunca a mano. | `inteligencia/` |
| **OPERACIÓN** | Se ejecuta. | `procesos/`, `sops/` |

**Regla dura:** `inteligencia/` jamás se escribe a mano. Se calcula desde CONTEXTO + DATA.

---

## 4. El ciclo de vida del dato

Toda información entrante recorre esto (detalle en `metodo/ciclo-del-dato.md`):

```
ENTRA → TRIAGE → DESTILA → ESTANDARIZA → DERIVA → PROPAGA
```

---

## 5. Memoria y trazabilidad

- **`memoria/estado-actual.md`** — dónde estamos, en prosa.
- **Git** — commit al cerrar cualquier trabajo. Mensaje real: qué, dónde, por qué.
- Cada proceso lleva su par `historico.md` + `framework.md` (ver `estructura/`).

---

## 6. Seguridad — línea roja

**NUNCA entran al repo:** credenciales, tokens, API keys, datos personales de tus clientes. Los secretos viven en variables de entorno (`.env`, nunca versionado). **Entra la lógica, nunca el dato.** Detalle en `sops/seguridad.md`.
