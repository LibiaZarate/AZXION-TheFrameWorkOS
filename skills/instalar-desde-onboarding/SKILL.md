---
name: instalar-desde-onboarding
description: Construye el sistema de un cliente DENTRO de sus propias cuentas (su GitHub, su Supabase, su Vercel) a partir de lo que contestó en onboarding.azxion.com. Úsala cuando un cliente aparezca con `listo_para_construir` en la vista `onboarding_avance`, o cuando Libia diga "instálale el sistema a <cliente>".
---

# Instalar desde el onboarding

**Resultado:** el cliente abre su Vercel, importa su repositorio y ve su app MVP con su pipeline, sus etapas y sus métricas. Su IA abre el repo y entiende todo su negocio. **Nada vive en cuentas de AZXION**; lo único de AZXION es el conocimiento con que se llenó.

> 🔴 **Un cliente, un Supabase.** Los datos del cliente nunca pasan por una base de AZXION ni por la de otro cliente. En *Proceso Comercial* solo quedan sus respuestas del formulario, de antes de tener sistema. La app lo comprueba sola y se niega a trabajar si la base no es la suya.

## 0 · Encontrar al cliente

En el Supabase de AZXION (proyecto *Proceso Comercial*):

```sql
select * from onboarding_avance order by ultimo_evento desc;
select respuestas from onboarding_respuestas where sesion_id = '<id>';
select evento, datos, created_at from onboarding_eventos where sesion_id = '<id>' order by created_at;
```

De los eventos salen: `acceso_confirmado` (usuario de GitHub y nombre del repo), `herramientas_guardadas` (qué IA usa), `listo_para_construir` (vista, BI, deseo) y si el WhatsApp quedó para la llamada.

Guarda en un archivo temporal un JSON con `respuestas` + `preferencias` (sin teléfono ni correo del cliente). Ese archivo es la única fuente: si falta algo, se pregunta; no se rellena por intuición.

## 1 · Compuerta de accesos

- Acepta la invitación de GitHub: `gh api user/repository_invitations` y `gh api -X PATCH user/repository_invitations/<id>`.
- Confirma escritura: `gh api repos/<cliente>/<repo> --jq .permissions.push` → `true`.
- Confirma que **el cliente ya creó su proyecto** en su organización de Supabase y que entraste como **Developer**. Con Administrator u Owner, sus proyectos gratis cuentan contra tu límite de dos y pueden bloquear que se cree el suyo. Si te invitó como Administrator, pídele que cree el proyecto y te cambie el rol.
- Si algo falta, **detente** y escríbele al cliente qué paso del onboarding falta. No sigas a medias.

## 2 · Armar el repo

```bash
scripts/montar_repo_cliente.sh <cliente> <repo> /ruta/respuestas.json
```

Deja la app (ZENTRIX) en la raíz y el framework en `cerebro/`, con el primer commit **a nombre del cliente** (su correo noreply de GitHub). Todo commit posterior también va con ese autor (`GIT_AUTHOR_NAME` / `GIT_AUTHOR_EMAIL`), o el Vercel gratis del cliente se niega a publicar.

## 3 · Llenar el segundo cerebro (`cerebro/`)

Sigue `skills/instalar-sistema-cliente` con las respuestas como entrevista ya hecha:

- `CLAUDE.md` §1 y `client.config.yaml` (negocio, ICP, oferta, estrella polar, evento de revenue, adopción).
- Arquitectura comercial: etapas con sus señales (`etapas_senales`), calificación, cuándo entra una persona (`escalamiento`, `quien_toca_lead`), objeciones y FAQs (`faqs`), promesas prohibidas (`promesas_limites`, `valores_no_negociables`), cadencia (`perdida_seguimiento`).
- **Manual del asistente** (`cerebro/` y `config/catalogo.config.js`). Cada sección sale de un bloque del formulario:

  | Sección del manual | Campos del formulario |
  |---|---|
  | Para qué sirve y qué no hace | `termina_con`, `nunca_hace` (+ `_otro`), `promesas_limites` |
  | Identidad y tono (tabla Hace / Evita) | `identidad` (+ `_nombre`), `trato`, `tono`, `si_bot`, `palabras_si_no`, `valores_no_negociables` |
  | Ficha del lead (dato, indispensable, cómo sacarlo) | `ficha_indispensable`, `ficha_opcional`, `ficha_propios`, `presupuesto_regla` |
  | Precios y tabla de referencia ya calculada | `da_precio`, `cotizacion_precios`, `precio_no`, `alcance_pagos` |
  | Qué hacer según lo que conteste | `sit_*` (una acción por situación), `situaciones_propias` |
  | Calificación, prioridad y estatus | `criterio_califica`, `prioridad_alta`, `segmentos_prioridad`, `estatus` |
  | Reglas de oro (van por encima de todo) | `reglas_oro` (+ `_otra`) |
  | Objeciones y preguntas frecuentes | `objeciones`, `faqs`, `temas_no_maneja`, `materiales` |
  | Entrega a la persona y mensaje al cliente | `pasa_cuando`, `aviso_entrega`, `dice_nombre_vendedor`, `quien_toca_lead`, `escalamiento` |
  | Seguimiento y nota que se guarda | `seguimiento_cadencia`, `seguimiento_despues`, `guardar_campos`, `perdida_seguimiento_notas` |
  | Flujo, mensajes y ejemplos de conversación | `mensajes_actuales` (link de carpeta o documento, o mensajes pegados), `mensajes_tipo` (qué mandó) |

  Antes de escribir el manual abre lo que venga en `mensajes_actuales`: de ahí salen el orden real de los mensajes, sus palabras y los ejemplos. Si el link no abre o la respuesta es anterior al 2026-12-16 (no trae el campo), pídeselo al cliente; no inventes su secuencia.

  Las casillas llegan como lista. Una casilla marcada por defecto **no es una decisión del cliente**: es la recomendación que aceptó. Confírmala en la llamada cuando pese, como precios, descuentos o a quién se pasa. Una objeción marcada sin respuesta en `faqs` va a la llamada; no se inventa la respuesta. Las respuestas de antes del 2026-11-26 traen `alcance_agente` y no traen estos campos: arma el manual con lo que haya y lleva el resto a la llamada.
- Cada dato se marca **confirmado** (lo dijo el cliente) o **inferido** (lo deduje). Lo que no está, va a `memoria/estado-actual.md` como pregunta abierta para la llamada.

## 4 · Configurar la app (`config/`)

Sigue `docs/MONTAR-CLIENTE.md` de la app: `marca.config.js` (nombre del negocio), `negocio.config.js` (etapas, compuerta, motivos, ticket — en 0 si no lo dio), `catalogo.config.js` (manual del agente, guardrails), `onboarding.config.js`. Las preferencias mandan:

- `vista: crm` → evalúa Odoo Community contra lo que ya da la app; recomienda en `memoria/estado-actual.md`, **no lo instales** sin hablarlo con el cliente.
- `bi: bi` → tableros con frameworks de BI (hechos y dimensiones, KPIs con definición y fuente). Primero dentro de la app; Metabase o Superset solo si la app no alcanza.
- `deseo` → se anota y se cumple si cabe en el MVP; si no, va al backlog.

Corre `npm install && npm test && npm run build`. Si algo falla, no subas.

## 4.5 · El nivel que eligió

`listo_para_construir.datos.nivel` (1 a 4) y, si es 3 o 4, `automatico` con sus reglas:

| Nivel | Qué se deja | Llave de IA |
|---|---|---|
| 1 · Ver todo claro | Tablero + mensajes de Zernio + su ayudante (Claude/Codex) leyendo el repo | No |
| 2 · Que me ayude a contestar | Lo anterior + su ayudante redacta respuestas y seguimientos; él envía | No |
| 3 · Contesta lo que elija | `config/piloto.config.js`: `nivel: 3`, `temas` = `automatico.que`, `cuando`, `canales`, `arranquePct` = `arranque_pct`, **`activo: false`** | Sí |
| 4 · Contesta todo | `config/piloto.config.js`: `nivel: 4`, `pasaAPersona` = `automatico.pasa_a_persona`, `canales` (todos los que tenga), `arranquePct`, **`activo: false`**; manual completo en `config/catalogo.config.js` (`agente`, `catalogo`, `faqs`) | Sí |

Los niveles 3 y 4 **nunca se encienden en la instalación.** Anota en `memoria/estado-actual.md` el nivel elegido y la fecha propuesta para activarlo. Es el extra de piloto automático de la oferta: confirma que esté vendido antes de configurarlo.

**¿Vende con cantidades, mínimos, objeciones o paso a una persona?** Entonces usa el agente completo: `motor: 'completo'` en `config/piloto.config.js` y `agente/negocio/` lleno con `skills/crear-agente`. Junta mensajes, entiende audios, calcula precios y da seguimiento, todo en la app y en el Supabase del cliente. No necesita n8n. Su llave de IA es `OPENROUTER_API_KEY` (una sola para el agente y los audios).

### Activación (en llamada, después de una semana de ver sus datos)

1. En su Vercel → *Settings* → *Environment Variables*, el cliente pega **su** llave de IA (`ANTHROPIC_API_KEY` u `OPENAI_API_KEY`) y **su** `ZERNIO_API_KEY`. Nunca pasan por ti ni por el repo.
2. Prueba con **tu propio número** como lead: `arranquePct` bajo y escríbele preguntas reales de su negocio; revisa en su tablero lo que contestó y a quién pasó. Ajusta `catalogo.config.js` hasta que no invente nada.
3. Cambia `activo: true` (commit con autor = cliente) y redeploy. Sube `arranquePct` por etapas (30 → 50 → 100) revisando conversaciones reales entre cada paso.
4. Apagar: `activo: false`, o pausar a un lead desde su ficha (`bot_pausado`).

Cómo decide el agente (`src/lib/piloto.js`): solo contesta mensajes nuevos de leads en los canales habilitados, dentro del % de arranque, sin pausa ni persona asignada; lee el manual y la conversación; si su respuesta trae marcadores, markdown, más de una pregunta o no es JSON válido, **no la manda**. Cuando pasa a persona marca `handoff_at`, se calla con ese lead y deja el motivo en su ficha.

## 5 · Su base de datos

En el proyecto que creó el cliente en **su** organización, aplica **todas** las `supabase/migrations/*.sql`, en orden. No copies llaves al repo. Si una migración truena, detente: todas corren en una base vacía (hay una prueba que lo comprueba), así que el error dice que la base no es nueva o no es la suya.

## 6 · Subir y avisar

`git push` al repo del cliente (autor = cliente). Escríbele por WhatsApp (texto aprobado por Libia) que ya puede seguir el paso 7 del onboarding: **Import** en Vercel → integración **Supabase** en su proyecto → abrir el repo en su IA.

## 7 · Conectar sus mensajes (después de que el cliente hizo Import en Vercel)

Con la URL de su app y su llave de Zernio (en variables de entorno de tu terminal, nunca en el repo):

```bash
ZERNIO_API_KEY=… SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… APP_URL=https://<su-app>.vercel.app node scripts/zernio.js webhook
ZERNIO_API_KEY=… SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/zernio.js historial
```

El primero hace que cada mensaje nuevo caiga solo en su tablero (`/api/zernio`, firmado con un secreto que sale de su llave de servicio: no hay que darle ninguna variable extra). El segundo trae lo que ya tenía. Verifica mandando un WhatsApp de prueba a su número y viéndolo aparecer como lead.

## Terminado

- `npm test` y `npm run build` en verde.
- La app abre en su Vercel y muestra sus etapas reales.
- Un mensaje de prueba a su WhatsApp aparece como lead en su tablero.
- Su IA, al leer `CLAUDE.md`, explica su negocio sin inventar.
- Lo inferido y lo faltante está listado para la llamada.
- Registra el evento en Supabase: `insert into onboarding_eventos (sesion_id, evento, paso) values ('<id>', 'sistema_entregado', 8);`
