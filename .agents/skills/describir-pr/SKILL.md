---
name: describir-pr
description: Redacta la descripción de un pull request de Feria Andina. Usala al abrir o actualizar un PR hacia modulo6 o main.
---

Redactá en Markdown la descripción del PR con los cambios de la rama, organizada en cuatro secciones:

- Qué cambia
- Por qué
- Cómo probarlo
- Riesgos

- Mencioná OpenAPI, el changelog, el comando `npm run check` y el workflow de CI si cambiaron.
- Indicá qué pruebas requieren PostgreSQL.
- Escribí `Refs #N` para cada issue, no `Closes`: los issues se cierran a mano después del merge en `modulo6`.
- Si una corrida de CI todavía no existe, dejala como pendiente.

Redactá únicamente la descripción. No modifiques archivos ni publiques el PR.

## Evidencia de uso real

- Módulo 5: se usó como `/describir-pr` en Copilot para redactar el [PR #3](https://github.com/csongedyanto/FeriaAndina/pull/3). Antes de publicarlo, se corrigió una observación desactualizada sobre OpenAPI (`docs/bitacora-m5.md`, sección Automatizaciones).
- `docs/plan.md` la fija como formato de los PR del Módulo 6.
- Módulo 6: Codex usó esta skill para redactar el [PR #27 de `modulo6` hacia `main`](https://github.com/csongedyanto/FeriaAndina/pull/27). La descripción registra qué cambió, por qué, cómo reproducir la verificación y el orden de las migraciones.
