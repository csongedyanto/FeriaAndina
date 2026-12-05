# Impacto del uso de IA · Módulo 6

## Cómo leer esta tabla

- **Talla de planificación:** las tallas S, M y L están registradas en `docs/plan.md`. La columna «Estimado sin IA» indica si se registró una estimación de tiempo específica.
- **Tiempo transcurrido con IA:** desde el primer pedido a Devin hasta el merge en GitHub. Incluye la ejecución, la revisión y las esperas de publicación y de CI. El trabajo activo y las esperas se registraron juntos.
- **«No registrado»:** falta una medición o una estimación comparable. La duración de un job de CI por sí sola queda fuera de esta medición.

## Estimaciones y mediciones

| Tarea | Talla de planificación | Estimado sin IA | Tiempo transcurrido con IA, incluida la revisión | Errores encontrados | Retrabajo | Balance |
|---|---|---|---|---|---|---|
| T-00 · CI hacia `modulo6` (#4) | S | No registrado | No registrado | No registrado | No registrado | El PR #15 se fusionó. Falta el registro del inicio. |
| HU-01 · Login con rol (#5) | M | No registrado | 41 min hasta el merge del PR #16 | El YAML no parseaba por un `Authorization: Bearer` sin comillas. `crear-usuario` perdía la repetición de la clave cuando entraba por tubería. | Se ajustó el esquema `Usuario` por rol y se corrigió `crear-usuario` con su prueba. | La prueba con el servidor real detectó el defecto de `crear-usuario`. |
| HU-02 · Acceso por cooperativa (#6) | M | No registrado | 7 min hasta el merge del PR #17 | Errores de TypeScript en la web en la primera corrida de `npm run check`. | Correcciones antes del commit. | La revisión del diseño delimitó qué rutas se protegerían en esta historia. |
| HU-03 · Publicar producto (#7) | M | No registrado | 8 min hasta el merge del PR #18 | `esPrecio` aceptaba `0.000000001` y rechazaba `9999999999.03`. Codex lo detectó en la revisión. | Devin corrigió el validador y agregó dos pruebas de integración. Antonella revisó el resultado e integró el PR. | La revisión detectó casos que faltaban en las pruebas iniciales. |
| HU-04 a HU-09 (#8 a #13), en lote | M + S + M + M + M + L | No registrado | 47 min hasta el último merge de los PR #19 a #24. Por historia: No registrado. | HU-07: claves con query string en una prueba de la web. HU-08: formato de hora de `Intl`, ajustado con `hourCycle: 'h23'`. | El cambio de alcance de «Agregar stock» generó dos commits nuevos y requirió reconstruir seis ramas. | Se integró el lote completo. El cambio de alcance obligó a rearmar las ramas antes de publicarlas. |
| T-10 · Verificación final (#14) | L | No registrado | No registrado por separado. El PR #25 ya se fusionó. | La cooperativa 4 veía avisos de alta y edición de la 3 al ingresar en la misma pestaña. | Una corrección con una prueba de regresión. | Devin detectó el defecto durante el recorrido en el navegador. |

## Lo que mostró la revisión

- **Tiempo:** el registro mide cuánto transcurrió hasta cada merge. Para calcular un ahorro hace falta una estimación comparable del tiempo sin IA.
- **Calidad:** Codex detectó el problema del precio al revisar el código. Devin detectó los avisos entre cuentas durante la prueba en el navegador. Ambos casos quedaron cubiertos por pruebas de regresión.
- **Retrabajo:** el cambio de alcance de «Agregar stock» requirió reconstruir seis ramas.

## Datos pendientes de medición

| Tarea | Dato que falta |
|---|---|
| T-00 | Inicio del pedido a Devin y registro de errores o retrabajo antes del merge del PR #15. |
| HU-04 a HU-09 | Tiempo de revisión por PR. El registro de ejecución corresponde al bloque completo. |
| T-10 | Tiempo dedicado exclusivamente a la verificación final, trabajada dentro del mismo lote. |
| Todas | Estimación comparable del tiempo requerido sin IA. |
