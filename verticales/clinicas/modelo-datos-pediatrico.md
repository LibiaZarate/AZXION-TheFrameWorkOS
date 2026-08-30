# Modelo de datos clínico — quien escribe no es el paciente

> La pieza que rompe a los bots genéricos y por la que casi ningún agente médico funciona de verdad.

## El error que todos cometen

Un CRM normal modela `contacto → conversación`. En una clínica pediátrica eso es **inservible**:

- Quien escribe es la **madre o el padre**; el paciente es **el niño**.
- Una misma persona puede traer **tres hijos**, con historias, edades y padecimientos distintos.
- El que refiere es **otro médico**, que no es ni tutor ni paciente y necesita su propio carril.

Un agente que trata cada conversación como un contacto plano confunde hermanos, pierde el episodio abierto y "se olvida" de todo. **Ese olvido nunca es del modelo: es contexto que no llegó.**

## El modelo

```
TUTOR ─ teléfono (identidad), nombre, relación con el paciente
  └── PACIENTE (1..n) ─ nombre, fecha de nacimiento, referido_por → REFERIDOR
        └── EPISODIO (1..n) ─ motivo, fecha de apertura, fecha de cierre
              └── CITA ─ tipo, sede, estado del embudo, causa

REFERIDOR (médico que refiere) ─ nombre, pacientes referidos, último loop cerrado
CONVERSACIÓN ─ hilo + memoria persistente, ligada al TUTOR
```

## Reglas duras del modelo

1. **La identidad es el teléfono del tutor**, no el nombre del paciente.
2. **Si el tutor tiene más de un paciente y no dice de cuál habla, se pregunta.** Nunca se asume.
3. **Un hermano nuevo es un PACIENTE nuevo bajo el mismo TUTOR** — no un tutor duplicado.
4. **El agente entra siempre con las dos fuentes:** la ficha (tutor + pacientes + episodio abierto) **y** la memoria de la conversación. Si falta una, no opera: lo dice y deriva.
5. **`referido_por` se captura en el intake, siempre.** En la mayoría de las clínicas la referencia médica es el canal #1 real, y casi nunca está medido.

## Por qué `REFERIDOR` es una entidad de primera clase

En clínicas de especialidad, el paciente suele llegar **referido por otro médico**. Ese referidor:
- no es paciente y no se le trata como tal;
- es la fuente de adquisición más rentable que existe;
- y **nadie lo tiene en una lista.**

Modelarlo permite cerrar el loop —agradecer la referencia y reportar que el caso se atendió— que es lo que hace que el referidor vuelva a referir. **Es el motor de crecimiento más barato de una clínica.**
