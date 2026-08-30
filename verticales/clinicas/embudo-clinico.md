# El embudo clínico y la métrica norte

## Los estados

```
lead → respondió → intención_calificada → agendada → confirmada → ASISTIDA
```

**Estados terminales adicionales:** `no_show(causa)` · `reagendada` · `perdida(causa)` · `derivada`

**Regla dura:** *"le contesté"* **no es un estado.** Un lead respondido que no llegó a estado terminal sigue abierto y entra a seguimiento. Es la fuga más común y la más invisible.

## La métrica norte de una clínica no es el volumen

La mayoría de los sistemas miden leads, mensajes o tiempo de respuesta. **En una clínica con agenda, el resultado real es otro:**

> **La varianza de la agenda.**

Un médico con 2 pacientes el lunes y 9 el sábado tiene el mismo total que uno con 5 y 6 — y una operación mucho peor: días muertos, días desbordados, equipo desgastado e ingreso impredecible.

**Se mide como la dispersión de pacientes atendidos por día.** El objetivo es aplanarla, no maximizar la suma.

**Sirve de candado de alcance:** lo que no baje la varianza, no entra al proyecto. Es lo que impide construir features bonitas.

## Métricas secundarias — existen solo para explicar la varianza

| Métrica | Qué explica |
|---|---|
| Tasa de no-show | El hueco de último minuto |
| Latencia de primera respuesta | La fuga en la entrada |
| % de handoff a humano | Cuánto falta del Manual |
| Conversión por origen | Qué canal merece inversión |
| **Caída entre etapas contiguas** | Dónde exactamente se cae el embudo |

## Los tres cortes que importan

1. **Por día de la semana** ← la varianza vive aquí.
2. **Por origen** — referencia médica · redes · directo.
3. **Por tipo** — primera vez · seguimiento · virtual.

## El baseline se mide, no se asume

Casi todo médico tiene una **percepción** de dónde pierde pacientes, y casi siempre es una cifra redonda dicha de memoria.

**Esa percepción no es el baseline: es una hipótesis.** La fase de medición existe para confirmarla o desmentirla, y desmentirla es un resultado tan valioso como confirmarla.
