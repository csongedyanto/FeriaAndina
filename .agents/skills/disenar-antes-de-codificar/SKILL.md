---
name: disenar-antes-de-codificar
description: Propone en el chat el diseño de una historia (contrato OpenAPI, permisos y casos de prueba) sin editar archivos. Usala antes de implementar historias que cambian la API, la autenticación o el aislamiento entre cooperativas.
---

Partí de `origin/modulo6` actualizado. Leé `AGENTS.md`, el issue, `docs/openapi.yaml` y el código relacionado.

Devolvé el diseño en el chat, sin editar archivos ni crear ramas:

1. Qué existe hoy, con las rutas, quién las usa y cómo se autentican.
2. Qué se protege o se agrega en esta historia y qué queda para los issues siguientes.
3. El cambio concreto de OpenAPI, como diff o YAML.
4. Los casos de prueba de la API y de la web. Cuando haya datos por cooperativa, usá dos cooperativas.
5. Una tabla de criterios del issue: cuáles se prueban en esta historia y cuáles quedan pendientes, sin marcarlos como cumplidos.
6. Las decisiones que tiene que tomar una persona.

## Evidencia de uso real

- HU-01 (#5): el contrato de sesiones se revisó antes de implementar. La revisión pidió separar `Usuario` por rol (commit `abd667e`). Ver `docs/bitacora.md`, decisión 1.
- HU-02 (#6): el diseño del router `/gestion` y del mismo 404 se aprobó en el chat y después se implementó en el PR #17. Ver `docs/bitacora.md`, decisión 2.
