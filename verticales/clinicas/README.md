# 🧩 Vertical Clínicas — el AIOS clínico genérico

> **Esto es el producto. Lo de abajo es la instancia.**

Aquí vive **solo** lo que es verdad en *cualquier* clínica. Nada de esta carpeta menciona a un médico, un precio, un teléfono o una regla de una clínica en particular.

## Qué hay aquí

| Archivo | Qué resuelve |
|---|---|
| [`linea-roja-clinica.md`](linea-roja-clinica.md) | Lo que un agente de salud **jamás** hace. La pieza que no se negocia |
| [`modelo-datos-pediatrico.md`](modelo-datos-pediatrico.md) | Quien escribe no es el paciente. El modelo que rompe a los bots genéricos |
| [`embudo-clinico.md`](embudo-clinico.md) | Los estados y la métrica norte de una clínica |
| [`manual-operativo-plantilla.md`](manual-operativo-plantilla.md) | La plantilla de la Capa 0 — el manual que se le extrae al médico |
| [`prompt-recepcion-triage.md`](prompt-recepcion-triage.md) | La plantilla del agente, con el scaffolding obligatorio |
| [`adaptacion-nueva-clinica.md`](adaptacion-nueva-clinica.md) | Cómo se instala esto en la clínica #2 |

## Las dos reglas que mantienen limpia esta carpeta

**1 · Regla de promoción.** Lo que se descubre trabajando con una clínica y resulta ser verdad para *cualquiera*, **sube aquí**. Así el servicio construye el producto mientras se entrega.

**2 · Regla de contaminación.** De aquí **no puede colgar** un precio, un nombre, un teléfono, un horario ni una regla clínica particular. Si aparece uno, está mal clasificado y baja a la instancia.

## Por qué existe la separación

Sin ella, la clínica #2 arranca de cero y el trabajo de la #1 se pierde. Con ella, cada clínica nueva **hereda todo lo genérico y solo se le extrae lo suyo** — que es la parte cara e irreemplazable.
