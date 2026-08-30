# AZXION — The Framework OS

> **El framework para construir el segundo cerebro operativo de tu negocio.**
> No es un chatbot con memoria. Es tu negocio, escrito de forma que una IA lo pueda ejecutar — y que corra sin depender de una sola cabeza.

Este repositorio es una **plantilla que forkeas y adaptas a tu negocio.** Trae el método, la estructura de carpetas, las reglas y las plantillas para montar tu propio segundo cerebro. La lógica específica de tu negocio (tus reglas, tu criterio) la escribes tú encima — eso es lo único que no se puede copiar.

---

## La tesis

Los agentes de IA de la mayoría de los negocios fallan. **No fallan por el modelo — fallan porque no existe el manual que el modelo debería seguir.** La lógica del negocio vive en la cabeza del dueño, en forma de intuición.

**Un segundo cerebro es ese manual operativo, hecho ejecutable. La IA es el runtime. El manual es el producto.**

---

## Cómo usar este framework

1. **Forkea** este repo a tu propia cuenta (un negocio = un fork).
2. **Lee** [`CLAUDE.md`](CLAUDE.md) — la constitución de tu segundo cerebro. Adáptala a tu negocio.
3. **Sigue el método** de [`metodo/auditar-documentar-loop.md`](metodo/auditar-documentar-loop.md): auditar → documentar → pasar a la IA → loop de feedback.
4. **Clasifica** toda tu información con las [4 naturalezas](metodo/4-naturalezas.md).
5. **Estructura** cada proceso con el [patrón histórico + framework](estructura/historico-framework-pattern.md).
6. **Opera** con la [guía de operación](guia-operacion.md).

---

## Qué hay aquí

| Carpeta / archivo | Qué es |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | La constitución de tu segundo cerebro (plantilla). Se lee primero, siempre. |
| [`metodo/`](metodo/) | El método: las 4 naturalezas, el ciclo de vida del dato, el loop de construcción. |
| [`estructura/`](estructura/) | Cómo organizar la información (el patrón histórico + framework por proceso). |
| [`sops/`](sops/) | Manuales operativos genéricos: anatomía de un prompt, seguridad. |
| [`verticales/`](verticales/) | El framework + lo que es verdad en toda una industria. Hoy: [`clinicas/`](verticales/clinicas/). |
| [`skills/`](skills/) | Las skills con las que un cliente instala su propio sistema, sin que estés en cada fase. |
| [`infraestructura/`](infraestructura/) | Esquemas de base de datos. **Un proyecto de Supabase por sistema operativo.** |
| [`onboarding/`](onboarding/) | Lo que el cliente completa **antes** de la primera sesión 1:1. |
| [`guia-operacion.md`](guia-operacion.md) | Cómo operar tu segundo cerebro día a día. |

---

## La regla de oro

**No se automatiza lo que no está documentado.** Automatizar un proceso ineficiente solo escala el caos. Primero se audita, luego se documenta, y solo al final se automatiza.

---

*Framework de AZXION. Adáptalo y mejóralo para tu negocio.*
