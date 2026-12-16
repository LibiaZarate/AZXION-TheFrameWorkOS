# Contrato de conexión

El agente **piensa**. No guarda ni envía. De eso se encarga quien lo llama. Por eso sirve con cualquier base de datos y cualquier canal.

> **¿El cliente usa el panel ZENTRIX? No conectes nada: ya está hecho.** El panel trae el agente en `agente/` y cumple los 9 pasos de abajo en código y en el Supabase del cliente, sin n8n. Se enciende con `motor: 'completo'` en `config/piloto.config.js`; guía: `docs/MONTAR-CLIENTE.md` §3 a §5 de la app.
>
> Este contrato es para conectarlo a **otra** cosa (n8n, otra app).

## La llamada

```http
POST /api/agente
Authorization: Bearer <AGENTE_CLAVE>
Content-Type: application/json
```

```json
{
  "lead": { "nombre": "Ana", "porciones": 50, "agente_pasos": "saludo,valor,precio:50" },
  "mensaje": "¿y para qué fecha lo tienen?",
  "conversacion": [
    { "emisor": "lead", "texto": "Precio para 50", "ts": "2026-12-16T17:00:00Z" },
    { "emisor": "agente", "texto": "…", "ts": "2026-12-16T17:00:08Z" }
  ]
}
```

- `lead` es la fila completa de la base, tal cual. Si es nuevo, `{}`.
- `mensaje` es lo que acaba de escribir. Si mandó varios seguidos, van juntos.
- `modo: "prueba"` sirve para un simulador y funciona aunque el negocio siga en `estado: ejemplo`.

## La respuesta

| Campo | Qué hacer con él |
|---|---|
| `ruta` | `responder`, `entregar` o `cerrar`: enviar `mensajes`. `pausado`, `ya_entregado` o `silencio`: no enviar nada |
| `mensajes` | Enviarlos en ese orden |
| `adjuntos` | Ids de archivos (los de `negocio.yaml`). Quien envía sabe qué archivo es cada uno |
| `guardar` | Columnas para actualizar en la fila. `null` significa borrar ese dato |
| `entrega.nota` | Si `ruta` es `entregar`: mandarla a la persona del equipo |
| `revision` | Qué corrigió el código. Guárdalo: ahí se ve qué mejorar |
| `version`, `uso` | Con qué versión contestó, cuánto tardó y cuánto costó |

## Lo que tiene que hacer quien conecta, en orden

1. **Recibir** el mensaje y contestar 200 a WhatsApp de inmediato.
2. **No repetir**: si ese `mensaje_id` ya existe, terminar.
3. **Guardar** el mensaje.
4. **Esperar unos segundos** y juntar lo que la persona siga escribiendo. Solo sigue la última ejecución.
5. **Pasar a texto** audios e imágenes. Si eso falla, la persona se guarda igual y se avisa al equipo.
6. **Leer** la fila y los últimos 20 mensajes, y llamar al agente.
7. **Volver a mirar** si alguien pausó al agente mientras pensaba. Si sí, no enviar.
8. **Enviar, y después guardar** los mensajes y `guardar`.
9. Si hubo **error** (cualquier respuesta distinta de 200): avisar a una persona. Nunca dejar a alguien sin respuesta y sin que nadie lo sepa.

Cuando una persona del equipo contesta desde el mismo número, pon `bot_pausado` en verdadero.

## Seguimientos

Un reloj (cada hora es suficiente) recorre las conversaciones abiertas y pregunta por cada una:

```json
{ "accion": "seguimiento", "lead": { }, "conversacion": [ ] }
```

- `ruta: "nada"` → no se manda, y `motivo` dice por qué.
- `ruta: "seguimiento"` → **primero guarda `guardar`, después envía**. Así un error al enviar no repite el mensaje. Si trae `plantilla`, se manda esa plantilla aprobada de WhatsApp en vez de texto libre.

Este camino no usa IA.

## Errores

| Código | Qué pasó |
|---|---|
| 400 | Faltan datos en la llamada |
| 401 | La clave no coincide, o tiene menos de 24 caracteres |
| 409 | El negocio sigue en `estado: ejemplo` |
| 413 | Conversación demasiado grande |
| 500 | Falló por dentro; el detalle está en los registros de Vercel |
| 503 | Falta la llave de la IA |
