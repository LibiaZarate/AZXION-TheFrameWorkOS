# Contrato de rutinas

Vale para toda skill que corra sola o todos los días: `laboratorio-conversacional-diario`, `curacion-de-datos`, `inteligencia-de-negocio`, `arquitecto-comercial` (cierre semanal) y `vigia`. Una rutina que no cumple esto no está viva, aunque esté programada.

> El silencio no distingue «todo bien» de «se murió».

## 1 · Cada corrida deja registro

Archivo: `inteligencia/rutinas/log/AAAA-MM-DD/<slug>.md` (fecha en `client.timezone`). La **primera línea** es una de estas, y nada más:

```
OK · <resumen en una línea>
HALLAZGOS <n> · <el más importante en una línea>
ERROR <razón> · <qué no se pudo hacer>
```

Si no hubo nada, igual se escribe `OK · nada que informar`. Debajo van las secciones de §3. **Sin datos personales**: `lead_id` abreviado, sin nombres, teléfonos ni citas.

Si la herramienta del cliente no permite escribir archivos desde la rutina programada, el mismo contenido se guarda en Supabase (`data_quality_observation` con `dimension = 'freshness'`, `fuente_sistema = '<slug>'` y el log en `meta`) y se dice en INSTALAR dónde quedó.

## 2 · Un conector en error nunca es OK

- Zernio, Supabase o cualquier fuente que responda 401, 403, 429, timeout o vacío inesperado → `ERROR`, con el conector y el código.
- Una corrida parcial (3 de 5 canales) es `ERROR`, no `OK` con menos datos. Lo que sí se leyó se reporta debajo, marcado como parcial.
- Sin dato se escribe `—` con la razón, nunca `0`.

## 3 · Hallazgos con ID y «sin cambios» en una línea

Cada hallazgo lleva un **ID estable** que se arma con lo que lo identifica, no con la fecha:

| Tipo | ID |
|---|---|
| Lead esperando respuesta del negocio | `ESP-<lead_corto>` |
| Propuesta sin aprobar | `APR-<lead_corto>-<etapa>` |
| Cobertura baja en un canal | `COB-<canal>` |
| Conector caído | `CON-<conector>` |
| Persona posiblemente duplicada | `DUP-<lead_corto>-<lead_corto>` |
| Pregunta sin responder | `PRE-<lead_corto>` |
| Vencimiento | `VEN-<qué>` |
| Otro | `<PREFIJO>-<objeto>` (se documenta la primera vez que aparece) |

**Antes de escribir, la rutina lee su log anterior** y clasifica cada hallazgo:

- **nuevo** → completo, en su sección.
- **cambió** (empeoró, mejoró, cruzó un plazo) → completo, diciendo qué cambió.
- **sin cambios** → **una línea** en `## Sin cambios`: `ID · qué · desde d/m · N días`.
- **cerrado** → una línea en `## Cerrados`: `ID · cómo se cerró`.

**Escalada:** día 2 igual → `· día 2`. Día 3 igual y **comprobado de nuevo en la fuente** (no copiado del log anterior) → sube a 🔴 y pasa arriba del reporte. Una alerta vieja no prueba que el problema siga.

## 4 · Un dueño por frente

Si dos rutinas ven lo mismo, una lo desarrolla y la otra lo menciona en una línea con el ID. Curación es dueña de la calidad; el laboratorio, de los leads; el vigía, de las rutinas y los vencimientos.

## 5 · Cuatro estados distintos

Escrita · programada · ejecutada · verificada. Una rutina está **viva** sólo cuando su primer log llegó y alguien lo leyó. En `client.config.yaml` → `rutinas`, `programada: true` se pone cuando de verdad está programada, no antes.

## 6 · Dónde corre

| Si la rutina… | Corre en |
|---|---|
| Usa conectores (Zernio, Supabase) y deja archivo o fila | Tareas programadas de la herramienta del cliente (Claude Code routines, Codex, ChatGPT tasks), si permiten conectores. Se verifica en cada cliente |
| Es una cuenta determinista sin juicio (refrescar vistas, contar) | Un script con cron (GitHub Actions con secrets, cron de Supabase). Sin IA por corrida |
| — | Nunca la computadora personal del dueño como base: se apaga en silencio |

Las credenciales viven en el entorno de la rutina, nunca en el repo.
