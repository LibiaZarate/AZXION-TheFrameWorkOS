# Agente base

Un agente de ventas completo que se copia a cada negocio. **El motor no se toca; solo se llena la carpeta `negocio/`.**

Piensa en una cafetera: la máquina es la misma en todos lados y lo que cambia es el café. `motor/` es la máquina. `negocio/` es el café.

```text
llega un mensaje
   ↓
1 ENTENDER   IA       ¿qué dijo? llena la ficha y reconoce la situación
2 DECIDIR    código   ¿qué toca? precio, pregunta, paso o pasar a una persona
3 REDACTAR   IA       lo escribe con el tono del negocio
4 REVISAR    código   ¿inventó un precio, prometió algo, repitió una pregunta? no sale
   ↓
responde, guarda la ficha o la pasa a una persona con su nota
```

## Las carpetas

| Carpeta | Qué es | ¿Se toca? |
|---|---|---|
| `negocio/` | Precios, preguntas, reglas, tono y textos del negocio | **Sí. Es lo único** |
| `motor/` | Entender, decidir, redactar, revisar, seguimientos | No |
| `api/` | La puerta por donde entra cada mensaje | No |
| `pruebas/` | Comprueban el motor y las conversaciones de `negocio/casos/` | No |
| `scripts/` | Crear, revisar, probar, examinar, actualizar | No |

Si un negocio necesita algo que `negocio/` no permite, se mejora **aquí, en la base**, con su prueba, y se lleva a los proyectos con `npm run actualizar`. Un motor distinto por cliente es un motor que nadie puede mantener.

## Un proyecto nuevo, paso a paso

1. **Crear.** Desde esta carpeta: `npm install` y `npm run nuevo -- /ruta/del/proyecto/agente`
2. **Llenar `negocio/`** en este orden:

   | Archivo | La pregunta que contesta |
   |---|---|
   | `negocio.yaml` | ¿Quién es, qué vende y a quién se le pasa? |
   | `precios.yaml` | ¿Cuánto cuesta y cuál es el mínimo? |
   | `ficha.yaml` | ¿Qué necesita saber una persona para vender? |
   | `secuencia.yaml` | ¿En qué orden platicas? |
   | `situaciones.yaml` | ¿Qué haces cuando dicen «está caro», «lo pienso», «ya no»? |
   | `preguntas.yaml` | ¿Qué te preguntan siempre y qué contestas? |
   | `calificacion.yaml` y `segmentos.yaml` | ¿Quién es buen cliente y cuándo entra una persona? |
   | `prohibido.yaml` y `reglas-de-oro.md` | ¿Qué no se debe decir nunca? |
   | `tono.md`, `textos/`, `ejemplos/` | ¿Cómo hablas? |
   | `casos/` | ¿Qué conversaciones reales tiene que resolver bien? (mínimo 5; mejor 20) |

3. **Revisar.** `npm run revisar` dice qué falta, muestra los precios que va a dar y avisa si un descuento por volumen quedó raro.
4. **Probar sin gastar.** `npm test` corre las conversaciones sin IA.
5. **Platicar con él.** `npm run probar` abre un chat en tu navegador. Al lado se ve qué entendió y qué decidió.
6. **Examinarlo.** `npm run examen` corre las conversaciones con la IA real. Se leen todas: que pasen no basta, tienen que sonar bien.
7. **Guardar datos.** `npm run tablas` imprime las tablas que pide esa ficha.
8. **Publicar.** Un proyecto de Vercel en la cuenta del negocio, con *Root Directory* en `agente` y las variables de `.env.example`.
9. **Conectar WhatsApp.** Con el panel ZENTRIX ya viene conectado y los pasos 1, 7 y 8 sobran: el agente vive dentro de la app. Con otra cosa, quien recibe los mensajes llama a `/api/agente`. Ver [CONTRATO.md](CONTRATO.md).
10. **Encender poco a poco.** Cambia `estado` a `listo`. Primero tu propio número, luego unos pocos clientes, y sube leyendo conversaciones reales.

Los pasos 5 y 6 también funcionan sin llave, con Claude Code en tu computadora: agrega `-- local`. Es solo para probar.

## Los tipos de negocio que cubre

| En `precios.yaml` | Para | Ejemplo |
|---|---|---|
| `modo: por_cantidad` | Precio por pieza, con mínimo y precio por volumen | Mayoreo, eventos, regalos |
| `modo: catalogo` | Muchos modelos, cada uno con sus medidas y su precio (van en `catalogo.yaml`) | Muebles, ropa, equipo, refacciones |
| `modo: lista` | Servicios o paquetes con precio fijo | Estudio, consultorio, taller |
| `modo: no_se_da` | El precio se da en una llamada | Proyectos a la medida |

Con `catalogo`, la IA solo reconoce qué modelo nombró la persona; el precio, la suma y las opciones más baratas las pone el código. Copia `pruebas/catalogo-de-prueba/catalogo.yaml` como punto de partida. En `ficha.yaml` agrega el dato `pedido` con `tipo: catalogo`; `linea`, `modelo`, `medida`, `piezas` y `total` son opcionales y se calculan solos (con `total` puedes calificar: `{ dato: total, minimo: 30000 }`). `{enlace}` pone la página del producto del que se habla.

Todavía no cubre: confirmar existencias, cobrar dentro del chat ni agendar directo en un calendario.

## Los candados que ya vienen puestos

- Un precio que no salió de `precios.yaml` o `catalogo.yaml` no se envía.
- La cantidad y el nombre solo se guardan si la persona los escribió.
- Si lo que escribe la IA no pasa la revisión dos veces, sale un texto tuyo que sí contesta.
- Cuando entra una persona, el agente se calla.
- Los seguimientos tienen tope por persona, horario y un máximo de uno al día.
- Con el negocio de ejemplo no contesta a clientes reales.
- Un proyecto no se puede crear copiando el de otro cliente.

## Cuando falla una conversación

1. Cópiala a `negocio/casos/`, sin nombre ni teléfono, con lo que debió pasar.
2. Corre `npm run examen` y mira que falle.
3. Corrige **un** archivo de `negocio/`.
4. Corre todo otra vez: esa ya pasa y las demás siguen bien.
5. Súbele uno a `version`.

## Mejorar la base

Cambia `motor/`, agrega su prueba, sube `VERSION` en `motor/index.js` y lleva la mejora a cada proyecto con `npm run actualizar -- /ruta/del/proyecto/agente`. Nunca toca `negocio/` y se niega si hay cambios sin guardar en Git.

## Privacidad

En este repositorio no entran nombres, teléfonos ni conversaciones de clientes, tampoco llaves. El ejemplo es una pastelería inventada.
