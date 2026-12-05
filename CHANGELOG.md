# Changelog

Los cambios importantes de Feria Andina se documentan en este archivo.
El formato sigue Keep a Changelog y el proyecto usa Semantic Versioning.

## [Unreleased]

### Added

- Inicio, consulta y cierre de sesión con roles cooperativa y comprador (`/sesiones`).
- Tabla `usuarios` con claves guardadas con scrypt y tabla `sesiones` que guarda solo el hash del token.
- Comando `crear-usuario` para crear cuentas desde la consola con la clave oculta.
- Formulario de ingreso, cierre de sesión y vista de solo lectura para la cooperativa.
- Rutas `GET /gestion/productos` y `GET /gestion/productos/{id}`, que toman la cooperativa de la sesión y exigen el rol cooperativa.
- `POST /gestion/productos` y formulario de alta en la vista de la cooperativa.
- `PATCH /gestion/productos/{id}` y edición de productos desde la vista de la cooperativa.
- `POST /gestion/productos/{id}/stock` y acción «Agregar stock» en cada producto de la cooperativa.
- `DELETE /gestion/productos/{id}` con baja lógica (`api/sql/productos-baja.sql`) y botón «Dar de baja» con confirmación.
- `GET /gestion/pedidos` y pestaña «Pedidos» en la vista de la cooperativa.
- `PATCH /gestion/pedidos/{id}` con las transiciones recibido → preparado → entregado, fecha de entrega y migración `api/sql/pedidos-estados.sql` (los pedidos `pendiente` pasan a `recibido`). Botones «Marcar como preparado» y «Marcar como entregado».
- `GET /gestion/ventas` y pestaña «Ventas» con unidades e importe por producto en el mes de entrega.

### Fixed

- Al cerrar sesión, vencer la sesión o ingresar con otra cuenta en la misma pestaña se limpian productos, avisos, pedidos, ventas y catálogo de la cuenta anterior.

### Changed

- `POST /pedidos` exige sesión de comprador (401 sin sesión, 403 para cooperativas), guarda `comprador_id` de la sesión, el estado inicial `recibido` y el precio unitario de cada ítem (`api/sql/pedidos-comprador.sql`). El catálogo envía el token al confirmar.

- La vista de la cooperativa usa `/gestion/productos` en lugar de enviar su `cooperativaId` a `/productos`. Si la sesión venció, vuelve al ingreso.

## [1.1.0] - 2026-12-04

### Added

- Creación de pedidos con validación de stock y actualización en PostgreSQL.
- Pruebas unitarias de stock y pruebas de integración para pedidos.
- Documentación OpenAPI para productos y pedidos.
- Comando `check` y workflow de CI para ejecutar lint y tests.
- Comando de Copilot `/describir-pr` para preparar la descripción del PR.

### Changed

- README con instrucciones de instalación verificadas desde un clon limpio.

### Fixed

- El registro de errores de la API dejó de incluir el detalle interno de las excepciones.