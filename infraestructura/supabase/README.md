# infraestructura/supabase/

> **Regla dura: un proyecto de Supabase por sistema operativo.** Nunca dos negocios en la misma base.
> Tampoco en una de AZXION: el proyecto lo crea el cliente en su organización, y la app ZENTRIX rechaza las bases ajenas.
> Es la garantía de aislamiento de [`../../sops/seguridad.md`](../../sops/seguridad.md) §1, y en salud no es opcional.

## Cómo se despliega (modelo agencia)

El desarrollo ocurre del lado del implementador; **el cliente recibe todo montado.**

```
implementador escribe  →  supabase/migrations/*.sql  en el repo DEL CLIENTE
                       →  push
                       →  la integración GitHub↔Supabase aplica la migración
                       →  se verifica contra ejecución real
```

**Ninguna credencial toca el repositorio.** La integración de GitHub autoriza del lado de Supabase; no hay llave que versionar. Los secretos de runtime viven en variables de entorno.

## Los esquemas

| Archivo | Qué es |
|---|---|
| [`00-base.sql`](00-base.sql) | Base conversacional heredada: contacto, conversación, mensajes, handoff y embudo compatible con clínicas |
| [`05-comercial.sql`](05-comercial.sql) | Núcleo comercial adaptable: identidad multicanal, atribución, oportunidades, eventos, decisiones y calidad |
| [`06-migracion-comercial-v2.sql`](06-migracion-comercial-v2.sql) | **Solo** para instancias que ya corrieron la primera versión del `05`. Una instancia nueva lo salta |
| [`10-clinicas.sql`](10-clinicas.sql) | El vertical clínico: tutor → paciente → episodio → cita, referidores |

Se aplican **en orden**. El `00` nunca depende del vertical. `05-comercial.sql` se activa cuando la instancia requiere inteligencia comercial; un vertical puede depender de `00` y, cuando corresponda, de `05`.

> Nota de evolución: `estado_embudo_t` del esquema base nació del caso clínico y se conserva por compatibilidad. Las etapas comerciales nuevas se definen en `etapa_comercial_def`; no deben agregarse al enum clínico.

## RLS — desde el minuto uno, no después

**Toda tabla nace con `ENABLE ROW LEVEL SECURITY` y sin política permisiva por defecto.** Una tabla sin política no se lee: falla cerrada.

🔴 **La `service_role` key bypasea RLS.** Nunca se usa desde el navegador, nunca se comparte por chat, nunca entra al repo. El runtime opera con un rol de servicio propio y permisos mínimos.

## Curación del dato

Toda entrada manual sigue el estándar definido en el esquema (enums, no texto libre). Si el dato entra sucio, la capa de INTELIGENCIA calcula sobre basura — y ahí no hay modelo que lo salve.
