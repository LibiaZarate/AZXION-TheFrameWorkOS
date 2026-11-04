---
name: inteligencia-de-negocio
description: "Business intelligence para el agente del second brain de cualquier negocio. Primero descubre la base de datos que tenga (Supabase, Postgres u otra) y se adapta a su estructura; después convierte lo registrado (eventos, etapas, objeciones, preguntas, recursos, seguimientos, mensajes y calidad) en un modelo estrella de vistas bi_* en Supabase y en tableros al estilo Tableau: KPI con delta, embudo, tendencia, voz del cliente, efectividad de seguimiento y cohortes. Úsala SIEMPRE que el dueño pida «tablero», «dashboard», «BI», «KPIs», «gráficas», «conectar Tableau / Looker / Metabase», «cómo vamos este mes», «compara semanas», «cohortes» o «exporta los datos para analizar». Mide y muestra; el diagnóstico de la fuga es de arquitecto-comercial."
---

# Inteligencia de negocio

> Un tablero no es para ver números: es para que el dueño decida algo en dos minutos.

Las otras skills **capturan** (laboratorio), **limpian** (curación), **diagnostican** (arquitecto) y **actúan** (seguimiento). Esta skill **modela y muestra**: deja una capa de BI estable que cualquier herramienta (Tableau, Looker Studio, Metabase o una página HTML) puede leer sin tocar las tablas crudas.

Lee de `client.config.yaml` (si existe): `laboratorio` (esquema, etapas, `revenue_stage`, `revenue_source`), `quality_gates` y `business`.

## Paso 0 · Descubrir la base (siempre, antes de medir)

No asumas tablas. Cada negocio tiene su estructura. Sigue [references/descubrir-la-base.md](references/descubrir-la-base.md): lista esquemas, tablas, columnas y relaciones con el conector que tenga el agente (por ejemplo `@supabase`), mira una muestra, y escribe el mapa de conceptos → tablas en `inteligencia/bi/mapa-de-datos.md`. Si ese mapa ya existe, léelo y verifica que sigue vigente. Lo que no exista en la base es «no medible», nunca inventado.

## Reglas

0. **Contrato de rutinas.** Si corre programada (por ejemplo, el corte semanal), cumple [../CONTRATO-DE-RUTINAS.md](../CONTRATO-DE-RUTINAS.md): log con `OK` / `HALLAZGOS` / `ERROR`, y una vista que falla es `ERROR`, nunca un tablero con huecos presentado como completo.

1. **Calidad primero.** Lee `bi_calidad` o corre `curacion-de-datos`. Si un canal está 🔴, el tablero lo dice arriba y no muestra tasas de ese canal.
2. **Una sola definición por métrica.** Toda gráfica sale de una vista `bi_*` (o, sin permiso para crear vistas, de la misma consulta guardada en el mapa). Así una métrica se calcula igual cada vez.
3. **Cero columnas nuevas.** Todo se deriva de lo que ya se registra. Si falta un dato, se dice «no medible» y qué evento falta.
4. **Cada tasa con su n.** Menos de 20 en la base = «señal», no tasa.
5. **Dinero sólo confirmado.** Ingreso = sólo pagos confirmados por la fuente de pagos del negocio (`revenue_source` o la tabla que el mapa señale). Lo declarado en chat va aparte y rotulado.
6. **Sin datos personales** fuera de la base: `lead_corto`, nunca nombre ni teléfono, ni en exportaciones ni en tableros públicos.
7. Crear las vistas o el usuario de solo lectura es un cambio en la base: se propone y lo aprueba `laboratorio.approver`. Mientras tanto, la skill responde corriendo las mismas consultas sin crear nada.

## El modelo (esquema estrella)

[references/modelo-bi.sql](references/modelo-bi.sql) — probado contra el esquema del framework. Si la base del negocio es otra, se escriben las mismas vistas `bi_*` (mismos nombres y columnas de salida) sobre sus tablas, según el mapa del paso 0.

| Capa | Vistas |
|---|---|
| Base | `bi_evento_vigente` (sin eventos compensados) |
| Dimensiones | `bi_dim_fecha`, `bi_dim_etapa`, `bi_dim_lead` (canal, etapa actual, etapa máxima, perdido, no es lead) |
| Hechos | `bi_fct_evento` (un renglón por evento), `bi_lead_mensaje`, `bi_fct_mensaje_dia` |
| Métricas | `bi_embudo` (acumulado), `bi_kpi_semana`, `bi_voz_del_cliente`, `bi_seguimiento_efectividad`, `bi_cohorte`, `bi_calidad` |

«No es lead» sale de todos los denominadores. El embudo es acumulado: un lead cuenta hasta la etapa más alta que alcanzó.

## Los tableros

[references/tableros.md](references/tableros.md): ejecutivo, voz del cliente, operación y seguimiento, y cohortes, con la vista que alimenta cada visual y cómo conectar cada herramienta.

## Flujo

1. **Descubrir y mapear** la base (paso 0).
2. **Instalar (una vez):** proponer las vistas y, si se usará una herramienta externa, el usuario `bi_lector`. Con la aprobación, crear y verificar que cada vista responde.
3. **Pregunta puntual** («¿cómo vamos este mes?»): consultar las vistas y responder con tarjetas en texto: valor, delta contra el periodo anterior, n y una línea de lectura.
4. **Tablero:** generar la página o guiar la conexión a la herramienta que use el dueño.
5. **Cierre semanal:** entregar los números de `bi_kpi_semana` y `bi_embudo` al `arquitecto-comercial`, que es quien interpreta la fuga.

## Salida en texto

```
📈 Semana 2026-S45 · [negocio] · calidad 🟢
Leads con actividad 41 (+8 vs. S44 · prom. 4 sem. 35)
Llegan a propuesta 9 de 41 (22 %) · S44: 6 de 33 (18 %)
Pagos confirmados 3 · ingreso $X (declarados en chat sin confirmar: 2)
Objeción líder: precio · 7 personas · 3 atendidas
FUP 2 es el que más responde: 5 de 12 en 48 h (señal: n < 20)
Lectura: más volumen y conversión estable. El diagnóstico va al arquitecto.
```

## Lo que no hace

No escribe eventos ni corrige datos (curación), no explica por qué cae el embudo (arquitecto), no publica tableros con datos personales y no conecta herramientas con credenciales de escritura.
