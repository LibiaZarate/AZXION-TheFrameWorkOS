---
name: instalar-desde-onboarding
description: Construye el sistema de un cliente DENTRO de sus propias cuentas (su GitHub, su Supabase, su Vercel) a partir de lo que contestó en onboarding.azxion.com. Úsala cuando un cliente aparezca con `listo_para_construir` en la vista `onboarding_avance`, o cuando Libia diga "instálale el sistema a <cliente>".
---

# Instalar desde el onboarding

**Resultado:** el cliente abre su Vercel, importa su repositorio y ve su app MVP con su pipeline, sus etapas y sus métricas. Su IA abre el repo y entiende todo su negocio. **Nada vive en cuentas de AZXION**; lo único de AZXION es el conocimiento con que se llenó.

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
- Confirma que eres Administrator en su organización de Supabase.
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
- Cada dato se marca **confirmado** (lo dijo el cliente) o **inferido** (lo deduje). Lo que no está, va a `memoria/estado-actual.md` como pregunta abierta para la llamada.

## 4 · Configurar la app (`config/`)

Sigue `docs/MONTAR-CLIENTE.md` de la app: `marca.config.js` (nombre del negocio), `negocio.config.js` (etapas, compuerta, motivos, ticket — en 0 si no lo dio), `catalogo.config.js` (manual del agente, guardrails), `onboarding.config.js`. Las preferencias mandan:

- `vista: crm` → evalúa Odoo Community contra lo que ya da la app; recomienda en `memoria/estado-actual.md`, **no lo instales** sin hablarlo con el cliente.
- `bi: bi` → tableros con frameworks de BI (hechos y dimensiones, KPIs con definición y fuente). Primero dentro de la app; Metabase o Superset solo si la app no alcanza.
- `deseo` → se anota y se cumple si cabe en el MVP; si no, va al backlog.

Corre `npm install && npm test && npm run build`. Si algo falla, no subas.

## 5 · Su base de datos

Con tu acceso de Administrator, crea el proyecto en **su** organización (región cercana a México; confirma el costo: debe ser $0 en plan gratis) y aplica `supabase/migrations/*.sql` en orden (incluye `0010_entrada_zernio.sql`). No copies llaves al repo.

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
