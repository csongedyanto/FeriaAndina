# Impacto del uso de IA · Módulo 6

## Cómo leer esta tabla

- **Estimación sin IA:** es la talla del backlog en `docs/plan.md`, que es una estimación y no una medición: S llega a medio día, M es alrededor de 1 día y L son 2 días o más.
- **Tiempo real con IA, incluida la revisión:** va desde la hora del primer pedido de la historia a Devin hasta el merge del PR en GitHub. Ese intervalo incluye el trabajo de Devin, la revisión de Antonella, la publicación de la rama y el merge. No incluye el tiempo para escribir el pedido ni la revisión posterior al merge.
- **Duración de CI:** no se usa como tiempo total. Una corrida dura alrededor de 1 minuto.
- **«No registrado»:** el dato no quedó guardado. La última sección dice qué falta para completarlo.

## Estimaciones y mediciones

| Tarea | Estimación sin IA (plan) | Tiempo real con IA, incluida la revisión (medido) | Errores encontrados | Retrabajo | Balance |
|---|---|---|---|---|---|
| T-00 · CI hacia `modulo6` (#4) | S | No registrado | No registrado | No registrado | Merge del PR #15 a las 21:07. Falta la hora de inicio. |
| HU-01 · Login con rol (#5) | M | 41 min: pedido del contrato a las 21:08, merge del PR #16 a las 21:49 | El YAML no parseaba por un `Authorization: Bearer` sin comillas. `crear-usuario` perdía la repetición de la clave cuando entraba por tubería: se detectó en la prueba con el servidor real. | Un commit por la revisión del contrato (`Usuario` por rol) y la corrección de `crear-usuario`, con su prueba | Mucho menor que M. El defecto de `crear-usuario` apareció recién al usar el comando de verdad, no en las pruebas iniciales. |
| HU-02 · Acceso por cooperativa (#6) | M | 7 min: pedido de diseño a las 21:50, merge del PR #17 a las 21:56 | Errores de TypeScript en la web en la primera corrida de `npm run check`, corregidos antes del commit | Ninguno después de la entrega | Mucho menor que M. Antes de implementar, el diseño se aprobó en el chat. |
| HU-03 · Publicar producto (#7) | M | 8 min: pedido a las 21:57, merge del PR #18 a las 22:04 | `esPrecio` aceptaba `0.000000001` y rechazaba `9999999999.03`. Lo detectó Antonella al revisar. | Un commit de corrección con 2 pruebas de integración | Las pruebas de la IA no detectaron el error de punto flotante. La revisión humana sí. |
| HU-04 a HU-09 (#8 a #13), en lote | M + S + M + M + M + L | 47 min para el lote: pedido a las 22:06, merges de los PR #19 a #24 entre las 22:49 y las 22:53. Por historia: No registrado | HU-07: claves con query string en una prueba de la web. HU-08: formato de hora de `Intl` (se agregó `hourCycle: 'h23'`). | Cambio de alcance a las 22:19 («Agregar stock» en #8): 2 commits nuevos y la cadena de 6 ramas reconstruida con conflictos en OpenAPI, rutas, pruebas y documentación | El lote entero tomó menos que una sola M. El cambio de alcance obligó a rearmar las ramas, y se pudo porque todavía no estaban publicadas. |
| T-10 · Verificación final (#14) | L | No registrado: el PR #25 sigue abierto | Avisos de alta y edición de la cooperativa 3 visibles para la 4 en la misma pestaña. Se detectó en la prueba en el navegador. | Un commit de corrección con una prueba de regresión | Las pruebas unitarias no lo detectaron. El recorrido en el navegador sí. |

## Lo que dejó el uso de IA

- **Velocidad:** las historias M se cerraron en minutos, no en días. La diferencia es grande, pero se mide contra tallas estimadas, no contra tiempos reales sin IA.
- **Errores que la IA no encontró sola:** los dos defectos más relevantes, el precio con punto flotante y la fuga de avisos entre cuentas, aparecieron en la revisión humana y en la prueba en el navegador. Las pruebas automáticas que escribió la IA no los cubrían.
- **Retrabajo:** el mayor fue el cambio de alcance de «Agregar stock», que obligó a reconstruir 6 ramas.

## Qué falta para completar los «No registrado»

| Tarea | Dato que falta |
|---|---|
| T-00 | Hora del primer pedido a Devin para T-00, y si hubo errores o retrabajo antes del merge del PR #15 |
| HU-04 a HU-09 | Tiempo de revisión de Antonella por PR, entre la entrega del bundle y los merges de las 22:49 a las 22:53. El trabajo de Devin se entregó en un solo bloque y no se puede separar por historia |
| T-10 | Hora del merge del PR #25. El tiempo se cierra en ese momento |
| Todas | Tiempo para escribir cada pedido y revisión posterior al merge, si se quieren contar |
| Todas | Confirmar que las tallas del plan se estimaron sin IA. Si no, hace falta una estimación sin IA por tarea |
