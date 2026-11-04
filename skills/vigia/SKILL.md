---
name: vigia
description: "Rutina diaria que vigila que nada del sistema comercial se apague en silencio: revisa que cada rutina programada (laboratorio diario, curación, BI, cierre semanal) haya dejado su log a tiempo y sin ERROR, agrupa los errores repetidos en una sola causa, prueba que Zernio y Supabase respondan y avisa de vencimientos (tokens, plan de Zernio, dominio, tarjeta) a 7, 3 y 0 días. Úsala SIEMPRE que el dueño pregunte «¿está corriendo todo?», «¿por qué no me llegó el reporte?», «¿qué se cayó?», «¿qué vence?», o como primera rutina del día, antes del reporte."
---

# Vigía

> El punto ciego de cualquier negocio con automatizaciones es lo que se apaga solo, en silencio, mientras miras otra cosa.

Corre cada mañana **antes** del reporte del laboratorio. Cumple [../CONTRATO-DE-RUTINAS.md](../CONTRATO-DE-RUTINAS.md). Sólo lee: no repara, no reprograma y no toca credenciales.

Lee de `client.config.yaml`: `rutinas` (qué rutinas existen, su cadencia y su ventana), `client.timezone` y `laboratorio.channels`.

## Qué revisa

**1. Las rutinas.** Para cada una con `programada: true`:
- ¿Hay log en `inteligencia/rutinas/log/` dentro de su `ventana_horas`? Si no → `RUT-<slug>` 🔴 «sin log hace X h».
- ¿Su primera línea es `ERROR`? → `RUT-<slug>` con la razón.
- ¿Su primera línea no es `OK`, `HALLAZGOS` ni `ERROR`? → el log no cumple el contrato: 🟡.

Las que tienen `programada: false` no son hallazgo: son plantilla.

**2. Una causa, no N problemas.** Si varias rutinas fallan con el mismo error (por ejemplo, 401 de Zernio), es un solo hallazgo `CON-zernio` que nombra las rutinas afectadas.

**3. Los conectores, con una llamada mínima:**
- Zernio: `accounts_list`; cada `zernio_account_id` de `laboratorio.channels` existe y está conectado. Si un id ya no aparece, la cuenta se reconectó y cambió: `CON-zernio-<canal>`.
- Supabase: `select 1` sobre el esquema de `laboratorio.db_schema`.

**4. La cola que se pudre.** Sin repetir lo que ya cubre curación (un dueño por frente), una línea con: propuestas pendientes de más de 3 días y la fecha del último evento escrito en `evento_comercial`. Si la última escritura es de hace más de 48 h con el laboratorio en modo laboratorio, es 🔴 aunque los logs digan OK.

**5. Vencimientos.** Lee `inteligencia/rutinas/vencimientos.md` (tabla `qué · vence · dónde se renueva · dueño`). Avisa a 7, 3 y 0 días como `VEN-<qué>`. Si el archivo no existe, una línea: «sin tabla de vencimientos».

## Qué escribe

`inteligencia/rutinas/log/<hoy>/vigia.md`, con el contrato:

```
HALLAZGOS 2 · laboratorio-diario sin log hace 31 h
## 🔴 Apagado o vencido
- RUT-laboratorio-diario · sin log hace 31 h (ventana 26 h) · causa probable: CON-zernio · acción: reconectar Zernio y correrlo a mano
## 🟡 Cojea
## 📅 Vence pronto
- VEN-plan-zernio · vence 11/11 (7 días) · se renueva en Zernio → Billing · dueño: Marco
## Sin cambios
## Cerrados
## ✅ Vivo
3 de 4 rutinas en ventana · Zernio ✔ · Supabase ✔ · última escritura hace 9 h
```

## Mensaje al dueño

Una línea, arriba del reporte del día: `✅ Vigía: 4/4 rutinas vivas` o `🔴 El reporte de ayer no corrió: Zernio pide reconectar (día 2)`. Si todo está bien, no agrega nada más.
