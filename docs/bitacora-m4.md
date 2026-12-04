# Bitácora M4 · Calidad antes del deploy

## Tests

- Regla elegida: validación del stock al crear un pedido. Si un producto aparece en más de un ítem, se suman las cantidades solicitadas antes de compararlas con el stock disponible.
- Casos borde de la IA:
  - Validado: pedir exactamente el stock disponible. Con stock de 2 y cantidad solicitada de 2, el pedido se acepta.
  - Validado: pedir una unidad más que el stock disponible. Con stock de 2 y cantidad solicitada de 3, el pedido se rechaza.
  - Validado: pedir una unidad cuando el stock es cero. El pedido se rechaza.
  - Validado: repetir un producto en dos ítems. Con stock de 2 y cantidades solicitadas de 1 y 2, se suman las cantidades y se rechaza el pedido.
  - Descartado como caso unitario de stock: pedir cero unidades. Se verificó en integración porque la API devuelve `400` durante la validación de la solicitud, antes de consultar el stock.
- Qué mostró la cobertura: al medirla después del primer refactor, la API alcanzó 94,15 % de cobertura de líneas y 83,33 % de ramas. La regla de stock alcanzó 100 % de líneas y 85,71 % de ramas. Quedaron sin cubrir los casos de cooperativa o producto inexistente (`404`) y producto de otra cooperativa (`400`).
- Integración: Supertest verificó con PostgreSQL de prueba que `POST /pedidos` devuelve `201`, guarda el pedido en estado `pendiente` y descuenta el stock. También se verificó que el `400` por cantidad cero y el `409` por stock insuficiente dejan los datos sin cambios. Después del segundo refactor, pasaron los 14 tests de la API.

## Refactors

| Smell | Archivo | Commit |
|---|---|---|
| La suma de cantidades y la validación de stock estaban mezcladas con la transacción. Se extrajeron a funciones que se pueden probar por separado. | `api/src/pedidos/pedidos.routes.ts` y `api/src/pedidos/pedidos.stock.ts` | `9c4a3f2` |
| El router reunía la respuesta HTTP y las operaciones de PostgreSQL. Se movió la transacción a un servicio y los 14 tests siguieron pasando. | `api/src/pedidos/pedidos.routes.ts` y `api/src/pedidos/pedidos.servicio.ts` | `e27bb04` |

## Code review (PR: [#2 del Módulo 1](https://github.com/csongedyanto/FeriaAndina/pull/2/files))

| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| La función puede devolver un importe negativo si recibe un descuento superior al 100 %. | Correcto | La fórmula multiplica el precio por `1 - descuento` y no valida el rango. Con precio `100`, cantidad `1` y descuento `1.2`, el resultado es `-20`. Falta acordar cómo debe responder la función ante ese dato. |
| El redondeo debería hacerse por ítem antes de sumar. | Discutible | El código redondea el total al final. Redondear por ítem puede cambiar el resultado y el test del PR usa un solo producto. Antes de cambiar la implementación, hay que confirmar qué regla de redondeo corresponde. |

- Mi observación: los tests del PR prueban el carrito vacío y el carrito con un solo producto. Agregaría una prueba con dos productos distintos, uno de $100 y otro de $150, para verificar que el total sea $250.

## Seguridad

## Seguridad

- npm audit: ejecuté la auditoría en `api` y `web`. Ambos reportes devolvieron `found 0 vulnerabilities`.
- Revisión de secretos: no encontré archivos `.env` en el historial de Git ni coincidencias con los patrones revisados de tokens, claves privadas o conexiones a PostgreSQL con contraseña.
- Control de acceso (OWASP A01:2025): `GET /productos` y `POST /pedidos` aceptan solicitudes sin identificación. Queda por confirmar si crear pedidos debe requerir un usuario autenticado.
- Vulnerabilidad corregida: el manejador de errores registraba el objeto de error completo, que podía contener datos internos. Se cambió por un mensaje fijo y se mantuvo la respuesta HTTP `500`. Categoría OWASP A09:2025, fallas de registro y alertas de seguridad.
- Test que lo demuestra: `api/test/errores.test.ts`. Antes del cambio dio `pass 0`, `fail 1`, porque el registro recibió el error completo. Después dio `pass 1`, `fail 0`, porque recibió únicamente el mensaje fijo.