# Biblioteca de prompts · Feria Andina

Cada skill tiene nombre, una descripción de cuándo conviene usarla y evidencia de al menos un uso real en este repositorio.

| Skill | Cuándo usarla | Evidencia de uso real |
|---|---|---|
| [`describir-pr`](describir-pr/SKILL.md) | Para redactar la descripción de un PR | PR #3 del Módulo 5 (`docs/bitacora-m5.md`). La versión para Copilot está en `.github/prompts/describir-pr.prompt.md` |
| [`disenar-antes-de-codificar`](disenar-antes-de-codificar/SKILL.md) | Antes de implementar una historia que cambia el contrato o los permisos | HU-01 (#5) y HU-02 (#6) |
| [`implementar-historia`](implementar-historia/SKILL.md) | Para implementar un issue del backlog | HU-03 a HU-09 (#7 a #13), PR #18 a #24 |
| [`verificacion-final`](verificacion-final/SKILL.md) | Para cerrar un sprint o el MVP | T-10 (#14), PR #25 |
| [`entregar-bundle`](entregar-bundle/SKILL.md) | Cuando el agente no puede hacer push | HU-01 a T-10 (PR #16 a #25) |

## Módulo 2

En el repositorio no hay prompts ni archivos del Módulo 2: el historial salta del Módulo 1 (`comparativa-m1.md`) al Módulo 3. La única referencia es `docs/bitacora-m5.md`, que menciona que el diseño del Módulo 2 incluía consultar un pedido por ID y cambiar su estado.

Para recuperarlo hace falta:

1. Copiar a `.agents/skills/<nombre>/SKILL.md` los prompts del diseño del Módulo 2 que estén fuera del repositorio, por ejemplo en el chat de la herramienta o en la entrega de Alkemy.
2. Usar cada uno en una tarea real.
3. Anotar en la skill la evidencia de ese uso (PR, commit o bitácora) antes de sumarla a esta tabla.
