# Estado actual — instancia AZXION

*Última actualización: 2026-09-16*

> Este archivo dice **dónde estamos hoy**, en prosa. Lo actualiza la IA (o vos) al cerrar cada sesión con trabajo sustancial. Es lo primero que se lee al arrancar, junto con `CLAUDE.md`.

## Sesión 2026-09-16 — rutina de delivery y mejora continua

Se agregó `sops/rutina-delivery-y-mejora-continua.md`, que define el recorrido completo de una instancia: descubrimiento, fork e aislamiento, Supabase, diseño de skills, construcción por recorrido prioritario, validación interna, tres rondas máximas de feedback, piloto, producción, Guardians, incidentes y Kaizen. También se agregó `onboarding/client-intake.template.yaml` para capturar la información del cliente y destilarla a `client.config.yaml`. La plantilla pasa el validador y las pruebas de contratos.

Queda pendiente llenar el formulario con un cliente real, crear su instancia aislada y ejecutar las migraciones e integraciones contra sus cuentas autorizadas.
