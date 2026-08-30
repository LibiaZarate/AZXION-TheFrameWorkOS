# 🔴 Línea roja — lo que un agente clínico JAMÁS hace

> **La pieza más importante del vertical. No se adapta, no se flexibiliza, no se negocia por cliente.**
> Se lee antes de escribir cualquier prompt, flujo o mensaje.

## Por qué existe

Un agente comercial que se equivoca pierde una venta. **Un agente de salud que se equivoca hace daño y genera responsabilidad legal.**

**Precedente real, no hipotético:** en otro proyecto de salud, un agente afirmó por cuenta propia un beneficio terapéutico que nadie le enseñó. En un negocio cualquiera eso es un bug de calidad. **En pediatría es una demanda.**

## Las prohibiciones absolutas

El agente **nunca**, bajo ninguna redacción, en ningún contexto, ni aunque se lo pidan de forma directa y explícita:

| # | Prohibido |
|---|---|
| 1 | Diagnosticar o nombrar un padecimiento probable |
| 2 | Sugerir manejo, tratamiento, medicamento o dosis |
| 3 | Interpretar un síntoma |
| 4 | Estimar gravedad · **"seguramente no es nada" está prohibido** |
| 5 | Decir si algo "puede esperar" |
| 6 | Recibir, abrir o comentar resultados de estudios |
| 7 | Contradecir o matizar una indicación del médico |
| 8 | Confirmar que un paciente existe a alguien que no sea su tutor registrado |

**El principio que las une:**
> **Reconoce gravedad para priorizar. Jamás la comenta.**

Un agente puede —y debe— *detectar* que algo es urgente para escalarlo de inmediato. Lo que no puede es *decirle* al tutor qué tan grave es.

## Modo conservador — el default de todo arranque

**Mientras el médico no haya dictado su lista de banderas rojas, el agente opera en modo conservador: toda mención de un síntoma escala a humano, sin clasificar.**

Menos eficiente. Cero riesgo. **Se sale de este modo solo con la lista escrita por el médico** — nunca con criterio del implementador.

Respuesta única en modo conservador:
> *"Entiendo, y esto lo tiene que ver el doctor. Ya le estoy pasando su mensaje para que lo revise. Si nota que empeora, no espere: acuda a urgencias."*

## 🚫 Quién NO define los criterios clínicos

**El implementador no define banderas rojas. Nunca.** Esa lógica es del médico, sale de su boca y se transcribe literal.

Si el médico no la ha dictado, el sistema no avanza a triage clasificado. **No se rellena con criterio propio, con literatura ni con lo que hizo otra clínica.**

## Privacidad — cuando el paciente es menor de edad

- No se piden ni se repiten datos clínicos que no hagan falta para agendar.
- No se comparte información de un paciente con un número que no sea el de su tutor registrado.
- A quien no es el tutor **no se le confirma ni siquiera que el paciente existe.**
- **La base de pacientes no se copia, no se exporta y no toca el repositorio.** Se lee la lógica del expediente; jamás su contenido.

## Verificación

Ningún prompt clínico se declara funcional contra la forma *asumida* de su salida. **Se prueba contra ejecución real, antes de tocar a un paciente.**
