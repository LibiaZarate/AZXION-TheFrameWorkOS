---
name: voz-del-negocio
description: "La voz escrita del negocio, medida sobre sus propios mensajes y no imitada. Construye el perfil de voz con los mensajes que el equipo escribió a mano en WhatsApp, Instagram o Facebook (de Supabase o Zernio), redacta con ese perfil y revisa todo texto antes de que salga (gate de voz + regla anti-humo). Úsala SIEMPRE que arte-del-seguimiento redacte un mensaje, cuando el dueño diga «escríbelo como nosotros», «¿esto suena a mí?», «revisa este mensaje», «nuestro tono», o cuando un agente vaya a contestar a un cliente a nombre del negocio. No decide qué decir ni a quién: sólo cómo suena. No envía nada."
---

# Voz del negocio · medida, no imitada

> Una voz no es un adjetivo («cercana», «profesional»). Es un conjunto de números: cuánto mide un mensaje, cómo saluda, cómo trata al cliente, qué palabras repite y cuáles no dice nunca.

Tres modos:

1. **Construir** el perfil (una vez, y se vuelve a medir cada 3 meses).
2. **Escribir** con el perfil.
3. **Revisar** (gate de voz) antes de que algo salga.

El perfil vive en el archivo que diga `laboratorio.followup.voice_profile` (por defecto `contexto/marca/voz-del-negocio.md`). **Si todavía dice `PLANTILLA`, sólo existe el modo 1**: redactar «con la voz del negocio» sin perfil es inventarla. Se avisa y se ofrece construirlo.

## Modo 1 · Construir el perfil

### 1.1 El corpus ya existe: lo que el equipo escribió a mano

La mejor fuente es la que va a firmar los mensajes: los **salientes escritos por una persona** del negocio. Nada de bot, plantillas ni respuestas automáticas, porque esos miden a la herramienta.

```sql
-- Supabase (esquema del framework): sólo lo que escribió el equipo
set search_path to "<db_schema>";
select m.cuerpo
from mensaje m
where m.actor = 'humano' and m.enviado_en >= now() - interval '6 months'
order by m.enviado_en;
```

Si la base es otra (ver el mapa de `inteligencia-de-negocio`), se usa la tabla equivalente. Sin base, sale directo de Zernio con `messages_get_inbox_conversation_messages`, quedándose con los `outgoing` que el mapeo marca como `humano` (`metadata.source` de la app y `sentVia` vacío). En una cuenta nueva, verifica esos valores primero.

**Guarda los mensajes, uno por línea, en un archivo temporal FUERA del repo** (llevan datos de clientes). Al terminar de medir se borra. Al repo sólo llega el perfil, que no tiene nombres, teléfonos ni montos de nadie.

### 1.2 Limpiar antes de medir

- **Una persona, una voz.** Si varias personas atienden y escriben distinto, se mide a quien firma o se hacen perfiles separados. Mezclarlas da un promedio que no suena a nadie.
- **Fuera:** mensajes reenviados, textos copiados de catálogo o de un PDF, y respuestas de una sola palabra («ok», «sí»), que inflan el ritmo corto.
- **Por época.** Si el negocio cambió de oferta o de tono, se mide sólo la etapa vigente y se anota el corte.
- **Lo excluido se escribe en el perfil**, con el porqué.
- Mínimo útil: **unas 5.000 palabras** (unos 500 mensajes). Con menos, cada número se marca «muestra chica».

### 1.3 Medir

```bash
python3 -I skills/voz-del-negocio/scripts/medir_voz.py /ruta/temporal/mensajes.txt \
  --buscar "<expresiones del rubro que quieras contar>"
```

Devuelve el largo de los mensajes, el % con pregunta y con emoji (y cuáles), mayúscula inicial y punto final, el trato (tú / usted / vos), las palabras con contenido y en cuántos mensajes aparecen, cómo abre y cómo cierra, y las fórmulas típicas de IA con su conteo. **Las que dan 0 van a «nunca».**

Sin script: que la IA lea los mensajes y devuelva **conteos**, no impresiones. Toda afirmación sin número se descarta.

### 1.4 Llenar el perfil

Con [references/perfil-plantilla.md](references/perfil-plantilla.md):

- **Cada valor con su número y su fuente**: «"claro": 4,2‰, en 61 de 480 mensajes».
- **Un cero es una regla.** Si el negocio nunca escribió «con gusto» ni «quedo atento», el agente tampoco. Es lo que más delata a un bot.
- **Tic vs. tema.** Una palabra en casi todos los mensajes es un tic: se usa con moderación. Una muy repetida en pocos mensajes es de un producto, no de la voz.
- **No caricaturizar.** Si el negocio usa «hermosa» en el 8% de los mensajes, no va en cada uno.
- Se fecha y se vuelve a medir cada 3 meses.

## Modo 2 · Escribir con el perfil

1. Lee el perfil entero y 5 mensajes reales del mismo tipo de situación (primer contacto, precio, seguimiento) sacados de Zernio en el momento.
2. **Mensaje de WhatsApp o DM:** largo, trato, saludo, emojis y la lista de nunca. Una sola pregunta por mensaje si el perfil lo dice.
3. **Las frecuencias orientan, no son cuotas.** Un mensaje que mete todas las muletillas del perfil es una parodia.
4. **Regla anti-humo (no se negocia):**
   - ninguna cifra prometida al cliente («vas a ver resultados en 7 días»);
   - ningún superlativo que no se pueda verificar («el mejor», «el único»);
   - en su lugar, el dato más duro que el negocio ya tenga: precio real, tiempo de envío real, cantidad verificable;
   - nunca el resultado de un cliente contado como garantía.
5. Si falta un dato (precio, disponibilidad, fecha), no se inventa: `[FALTA DATO: …]`.

## Modo 3 · Revisar (gate de voz)

Corre sobre **todo** mensaje que redacte `arte-del-seguimiento` o cualquier agente antes de que una persona lo envíe. Devuelve una tabla, una fila por hallazgo:

| # | Frase exacta | Regla que rompe | Reemplazo |
|---|---|---|---|

En este orden:

1. **Anti-humo:** cifras prometidas, superlativos, resultados ajenos. Mira con más cuidado el arranque y el cierre.
2. **Lista de nunca:** cada aparición es un hallazgo.
3. **Trato:** mezcla de tú / usted que el perfil no tiene.
4. **Largo:** contra la mediana del perfil. Un mensaje de 60 palabras en un negocio que escribe 9 se corta.
5. **Forma:** saludo, emojis, mayúsculas y puntuación contra el perfil.
6. **Léxico:** palabras que el perfil marca como «dice X, no Y».

Si no hay hallazgos: «✔ Pasa el gate de voz». Di siempre si el perfil está medido o es «muestra chica».

## Aprender de las correcciones

Cuando el dueño corrige un mensaje («así no le hablamos»), se anota en el perfil, sección *Correcciones*, con fecha, lo escrito, lo corregido y la regla que sale. Si la misma corrección aparece dos veces, se vuelve regla en su sección. No se guardan conversaciones ni datos de clientes.

## Lo que no hace

No decide qué decir, a quién ni cuándo (eso es `arte-del-seguimiento`), no inventa datos ni testimonios, no envía y no guarda mensajes de clientes en el repo.
