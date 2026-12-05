# Bitácora del Módulo 6 · Decisiones con IA

Registro de las decisiones importantes del MVP. La evidencia técnica de las pruebas, la instalación limpia y las corridas de CI está en [`bitacora-m6.md`](bitacora-m6.md).

- **Quién:** Antonella decide y revisa. Devin propone e implementa. La revisión de Devin no cuenta como revisión humana (ver `docs/plan.md`).
- **Prompts:** están resumidos. Las conversaciones completas no se guardan en el repositorio.

## 1. Contrato de sesiones antes del login (HU-01, #5)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Antonella (decisión) · Devin (propuesta) |
| Herramienta | Devin |
| Prompt resumido | Confirmar que el PR #15 está fusionado y preparar solo el cambio de `docs/openapi.yaml` para revisión: rutas de sesión, 401 frente a 500, rol y cooperativa tomados del usuario. Sin implementar el login ni tocar la web. |
| Propuesta | `POST /sesiones`, `GET /sesiones/actual` y `DELETE /sesiones/actual`. Token Bearer, vencimiento de 8 horas en el servidor, el mismo 401 para un email inexistente y una clave incorrecta, y 500 genérico ante fallas de la base. |
| Decisión | Aprobada, con un ajuste: en `Usuario`, `cooperativaId` debe ser un entero positivo para la cooperativa y `null` para el comprador (commit `abd667e`). También se aprobaron el token en `sessionStorage`, varias cuentas por cooperativa y el alta por consola con la clave oculta. |
| Motivo | Revisar el contrato antes del código evita retrabajo en la API y en la web, y el esquema por rol impide identidades incoherentes. |
| Verificación | Redocly lint sin errores nuevos. Pruebas de ambos roles, credenciales inválidas, `rol` y `cooperativaId` enviados en el body, token vencido, cierre de sesión y errores de base. `npm run check`: 52 tests de API y 13 de web. Merge del [PR #16](https://github.com/csongedyanto/FeriaAndina/pull/16). |

## 2. Prefijo `/gestion` y el mismo 404 para un recurso ajeno o inexistente (HU-02, #6)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Antonella (decisión) · Devin (propuesta) |
| Herramienta | Devin |
| Prompt resumido | Devolver el diseño en el chat, sin editar archivos: rutas de gestión que existen, qué proteger en esta historia y qué queda para las historias de ABM y pedidos, con casos de prueba con dos cooperativas. |
| Propuesta | Router `/gestion` con `exigirSesion` y `exigirRol('cooperativa')`, cooperativa tomada solo de la sesión, `cooperativaId` de la query ignorado y el mismo body de 404 para un producto ajeno o inexistente. Los criterios del body y de pedidos se difieren a #7, #8, #11 y #12. |
| Decisión | Aprobada. Esos criterios se dejaron pendientes, sin marcarlos como cumplidos. |
| Motivo | Responder distinto a un recurso ajeno que a uno inexistente revela qué IDs existen en otras cooperativas. |
| Verificación | `api/test/gestion.test.ts` con las cooperativas 3 y 4: 401, 403, aislamiento y 404 con el mismo body (`deepEqual`). `npm run check`: 95 tests de API y 15 de web. Merge del [PR #17](https://github.com/csongedyanto/FeriaAndina/pull/17). |

## 3. Validación del precio sin tolerancia de punto flotante (HU-03, #7, PR #18)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Codex (detectó el defecto) · Devin (propuso y aplicó la corrección) · Antonella (revisó el resultado e integró el PR) |
| Herramienta | Codex y Devin |
| Prompt resumido | Corregir `esPrecio`: la tolerancia al multiplicar por 100 acepta `0.000000001` y rechaza `9999999999.03`. Agregar pruebas de integración y conservar el rango y el contrato numérico. |
| Propuesta | Dejar de multiplicar por 100 y revisar que el decimal más corto que representa el número (`String(valor)`) tenga como mucho 2 decimales. |
| Decisión | Aceptada en la misma rama y el mismo PR (commit `5257fb1`). |
| Motivo | La tolerancia aceptaba precios con fracciones de centavo y rechazaba precios válidos cerca del máximo, porque los dos casos dependen del error de redondeo. |
| Verificación | `0.000000001` → 400 sin inserción. `9999999999.03` → 201, y en la base queda `9999999999.03`. Las dos pruebas fallaban con el `esPrecio` anterior y pasan con el nuevo. `npm run check`: 121 tests de API y 19 de web. Merge del [PR #18](https://github.com/csongedyanto/FeriaAndina/pull/18). |

## 4. «Agregar stock» como suma atómica en la API (HU-04, #8)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Antonella (pedido y decisión) · Devin (diseño e implementación) |
| Herramienta | Devin |
| Prompt resumido | Agregar «Agregar stock» junto a cada producto: mostrar el stock actual, pedir las unidades, sumar en una sola operación, aceptar solo enteros positivos, evitar el doble envío y mantener el control por cooperativa. Probar que 5 + 3 = 8 e integrarlo en la rama de #8. |
| Propuesta | `POST /gestion/productos/{id}/stock` con `{ unidades }` y un único `UPDATE productos SET stock = stock + $3 WHERE id = $1 AND cooperativa_id = $2 …`, sin leer el stock en la web para escribir el total. Contrato primero (commit `1ce4702`) y código después (`d4420a4`). Las ramas de #9 a #14 se rearmaron sobre el cambio. |
| Decisión | Aceptada. Se integró en `hu-04-editar-producto` y se reconstruyó la cadena de ramas antes de publicarla. |
| Motivo | Calcular el total en el navegador y enviarlo con `PATCH` puede pisar una suma o una compra simultánea. Un solo `UPDATE` relativo mantiene el stock correcto. |
| Verificación | Pruebas: 5 + 3 = 8, dos sumas simultáneas sin pisarse, 401, 403, el mismo 404 para un producto ajeno o inexistente, `cooperativaId` del body ignorado, 400 para `0`, negativos, decimales y desborde, y un producto dado de baja. En la web: un doble clic envía una sola solicitud. En el navegador: de 5 a 8, visible en la gestión y en el catálogo. CI verde en el [PR #19](https://github.com/csongedyanto/FeriaAndina/pull/19). |

## 5. Limpiar el estado al cambiar de cuenta (T-10, #14, PR #25)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Devin (detectó el defecto en la prueba en el navegador y propuso la corrección) · Antonella (revisión en el PR #25) |
| Herramienta | Devin, con su agente de pruebas en Chrome |
| Prompt resumido | Verificar el recorrido completo en el navegador, en escritorio y en celular, como parte de T-10. |
| Propuesta | Al iniciar, cerrar o vencer la sesión (`cambioDeCuenta` en `sesionSlice`), los slices de gestión, pedidos, ventas y catálogo vuelven a su estado inicial. |
| Decisión | Corregido en `t-10-verificacion-final` (commit `f273443`). |
| Motivo | Después de cerrar la sesión de la cooperativa 3 e ingresar con la 4 en la misma pestaña, seguían a la vista los avisos «Se publicó…» y «Se guardaron…» con nombres de productos ajenos. Es una fuga de datos entre cuentas aunque la API las aísle. |
| Verificación | Una prueba nueva de `App.test.tsx` falla sin la corrección y pasa con ella. En el navegador, sobre `f273443`, la cooperativa 4 ya no ve productos, avisos, pedidos ni ventas de la 3. CI verde del PR #25: [corrida 47463580890](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463580890). |

## 6. Ventas por mes de entrega en hora de Argentina (HU-09, #13)

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Antonella (decisión de producto en `docs/plan.md`) · Devin (implementación) |
| Herramienta | Devin |
| Prompt resumido | Ventas de pedidos entregados, por producto y por mes de entrega en hora de Argentina, con el precio histórico y filtradas por cooperativa. |
| Propuesta | `GET /gestion/ventas?mes=AAAA-MM`. El mes se calcula sobre `entregado_en AT TIME ZONE 'America/Argentina/Buenos_Aires'` y el importe usa `items_pedido.precio_unitario`. |
| Decisión | Aceptada. |
| Motivo | Un pedido entregado a las 23:30 del último día del mes en Argentina ya es del mes siguiente en UTC. Además, el precio actual del producto puede cambiar después de la venta. |
| Verificación | Pruebas de los límites del mes, de dos cooperativas, de pedidos recibidos o preparados que no suman y de un cambio de precio posterior a la venta. En el navegador, diciembre muestra las ventas y octubre el mensaje de mes vacío. CI verde en el [PR #24](https://github.com/csongedyanto/FeriaAndina/pull/24). |

## 7. Entrega por bundle cuando el push falla

| Campo | Registro |
|---|---|
| Fecha | 2026-12-04 |
| Quién | Antonella (decisión) · Devin (propuesta) |
| Herramienta | Devin |
| Prompt resumido | Si el push sigue dando 403, adjuntar un bundle para actualizar el PR. |
| Propuesta | `git bundle` con base `origin/modulo6` y comandos para importarlo sin cambiar los hashes. |
| Decisión | Aceptada en todas las historias. Antonella publica las ramas y fusiona. |
| Motivo | Devin no tiene permiso de escritura en el repositorio. Así, la publicación y el merge quedan bajo control humano, como pide `AGENTS.md`. |
| Verificación | Los hashes publicados coinciden con los entregados (por ejemplo, `b3a80c2` en el PR #25 y en su corrida de CI). |
