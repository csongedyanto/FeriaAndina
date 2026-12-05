---
name: implementar-historia
description: Implementa un issue del backlog del Módulo 6 en su propia rama, con el contrato primero, pruebas con dos cooperativas y npm run check. Usala para cada historia HU-xx una vez acordado el alcance.
---

1. Creá la rama desde `origin/modulo6`, o desde la historia anterior si se pide una cadena, con el nombre `hu-0X-descripcion-corta`.
2. Primero cambiá `docs/openapi.yaml`, en un commit propio.
3. Implementá reutilizando `exigirSesion`, `exigirRol(...)`, `cooperativaDeSesion` y `compradorDeSesion`. La cooperativa y el comprador salen de la sesión: si llegan en el body o en la query, se ignoran.
4. Filtrá por ID y cooperativa en la misma consulta. Devolvé el mismo 404 para un recurso ajeno o inexistente, y 500 genérico ante fallas de la base.
5. Si cambia el esquema, agregá una migración en `api/sql/` y probala desde cero y sobre una base existente con datos.
6. Pruebas:
   - API: 401, 403, aislamiento con dos cooperativas, 400 sin cambios en la base y 409 o 404 según corresponda.
   - Web: errores visibles y un solo envío ante un doble clic.
7. Actualizá `README.md`, `api/README.md`, `web/README.md` y `CHANGELOG.md` si cambian la API, la instalación o la vista.
8. Corré `npm run check` desde la raíz y pasá la salida real.
9. Usá `Refs #N` en los commits. No cierres issues ni hagas merges.

Respetá `AGENTS.md`: TypeScript estricto, sin `any`, nombres en español, sin dependencias nuevas, sin tocar `.env` y sin reorganizar carpetas.

## Evidencia de uso real

- HU-03 (#7, PR #18), HU-04 (#8, PR #19), HU-05 (#9, PR #20), HU-06 (#10, PR #21), HU-07 (#11, PR #22), HU-08 (#12, PR #23) y HU-09 (#13, PR #24). Cada rama tiene un commit `docs:` con el contrato antes del commit `feat:`.
- CI verde en los PR #19 a #24 (enlaces en `docs/bitacora-m6.md`).
