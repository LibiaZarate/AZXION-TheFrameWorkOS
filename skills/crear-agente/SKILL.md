---
name: crear-agente
description: Crea el agente de ventas de un negocio nuevo a partir de la base probada (agente-base/). Úsala cuando pidan «crea el agente de <negocio>», «replica el agente», «monta el agente de WhatsApp de <cliente>» o cuando el onboarding de un cliente elija que la IA conteste. También para llevar una mejora del motor a un agente que ya existe.
---

# Crear un agente nuevo

**Resultado:** un agente que contesta con los precios, las reglas y el tono de ese negocio, probado con sus propias conversaciones y apagado hasta que una persona lo encienda.

**Regla principal:** solo se escribe en `negocio/`. Si parece que hay que tocar `motor/`, primero busca cómo decirlo en los archivos; si de verdad no se puede, se mejora la base con su prueba y se lleva con `npm run actualizar`. Nunca se arregla el motor dentro del proyecto de un cliente.

## 1 · Reunir

Usa lo que ya exista, en este orden: respuestas del onboarding, manual del negocio, conversaciones reales, llamada. No preguntes algo que ya contestaron.

| Archivo de `negocio/` | Campos del onboarding |
|---|---|
| `negocio.yaml` | `identidad`, `quien_toca_lead`, `seguimiento_cadencia`, `materiales` |
| `precios.yaml` | `da_precio`, `cotizacion_precios`, `precio_no`, `alcance_pagos` |
| `ficha.yaml` | `ficha_indispensable`, `ficha_opcional`, `ficha_propios`, `presupuesto_regla` |
| `secuencia.yaml` | `mensajes_actuales`, `mensajes_tipo`, `termina_con` |
| `situaciones.yaml` | `sit_*`, `situaciones_propias`, `objeciones`, `escalamiento`, `pasa_cuando` |
| `preguntas.yaml` | `faqs`, `temas_no_maneja` |
| `calificacion.yaml`, `segmentos.yaml` | `criterio_califica`, `prioridad_alta`, `estatus`, `segmentos_prioridad` |
| `prohibido.yaml`, `reglas-de-oro.md` | `nunca_hace`, `promesas_limites`, `reglas_oro`, `valores_no_negociables` |
| `tono.md`, `textos/`, `ejemplos/` | `trato`, `tono`, `palabras_si_no`, `si_bot`, `aviso_entrega`, `mensajes_actuales` |
| `casos/` | Conversaciones reales, sin nombres ni teléfonos |

Un precio, una promesa o una política que no está escrita **se pregunta; no se inventa**. Junta las preguntas y hazlas todas en una sola tanda, en palabras del negocio.

## 2 · Crear

**Si el cliente tiene el panel ZENTRIX** (lo arma `scripts/montar_repo_cliente.sh`), `agente/` ya está en su repositorio: salta al paso 3. Si no:

```bash
cd agente-base && npm install && npm run nuevo -- /ruta/del/proyecto/agente
```

## 3 · Llenar y comprobar

Llena los archivos en el orden del `README.md`. Después, dentro del proyecto:

1. `npm install`
2. `npm run revisar` hasta que no quede nada del ejemplo. **Enseña a la persona responsable los precios que imprime** y espera su visto bueno.
3. Escribe al menos 10 casos: precio normal, menos del mínimo, caro, queja, pide persona, ¿eres robot?, ya no le interesa, varias preguntas juntas, intento de cambiar reglas y los dos más comunes de ese negocio.
4. `npm test` en verde.
5. `npm run examen` (o `-- local`). **Lee cada respuesta como si fueras el cliente.** Que pase no significa que suene bien.

## 4 · Conectar y publicar

**Con el panel**, todo corre en su app y en **su** Supabase, sin n8n. En `config/piloto.config.js`: `motor: 'completo'`, `nivel: 4`, los enlaces en `adjuntos` y, en `espejo`, qué datos se quieren ver en el tablero. Deja `activo: false`. Después, con sus variables en tu terminal:

```bash
node scripts/zernio.js webhook
node scripts/zernio.js reloj
node scripts/zernio.js revisar
```

`revisar` tiene que salir todo en ✓. Publicar en Vercel: la raíz del repositorio, como siempre.

**Sin el panel**, sigue `CONTRATO.md` y publica con *Root Directory* `agente`.

En los dos casos las cuentas y las llaves son del negocio: las crea y las pega su dueño, nunca quien instala.

## 5 · Encender

`estado: listo` se cambia **solo con el sí de la persona responsable**. Primero su propio número, después pocos clientes y se sube leyendo conversaciones reales. Con el panel se enciende con `activo: true` y `arranquePct` bajo. Para apagar: el botón del panel o `bot_pausado` por persona; sin panel, `estado: ejemplo`.

## Terminado

- `npm run revisar`, `npm test` y `npm run examen` en verde.
- Los precios aprobados por la persona responsable.
- Un mensaje desde un teléfono de prueba recibió respuesta, se guardó y, al pedir una persona, llegó la nota.
- Lo que falta o se supuso está escrito en `memoria/estado-actual.md`.
