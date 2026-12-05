# Feria Andina · API

API de Express y PostgreSQL para consultar productos, crear pedidos e iniciar sesión.

- `GET /productos?cooperativaId=3` lista los productos de una cooperativa.
- `POST /pedidos` exige sesión de comprador: crea el pedido en estado `recibido` con el comprador de la sesión, guarda el precio unitario de cada ítem y descuenta stock. Responde 401 sin sesión, 403 a una cooperativa y 409 sin cambios si no alcanza el stock.
- `POST /sesiones` inicia sesión con email y clave y devuelve un token que vence en 8 horas.
- `GET /sesiones/actual` devuelve el usuario de la sesión enviada en `Authorization: Bearer <token>`.
- `DELETE /sesiones/actual` cierra esa sesión.
- `GET /gestion/productos` lista los productos de la cooperativa de la sesión. Responde 401 sin sesión válida y 403 con rol comprador.
- `POST /gestion/productos` publica un producto en la cooperativa de la sesión. Si el body trae `cooperativaId`, se ignora. Con datos inválidos responde 400 y no guarda nada.
- `GET /gestion/productos/{id}` devuelve un producto de esa cooperativa. Un producto de otra cooperativa responde 404, igual que uno inexistente.
- `PATCH /gestion/productos/{id}` modifica nombre, precio, stock o categoría de un producto de esa cooperativa. Con datos inválidos responde 400 y con un producto ajeno, 404; en los dos casos no cambia nada.
- `POST /gestion/productos/{id}/stock` con `{"unidades": 3}` suma esas unidades al stock guardado en una sola sentencia (`stock = stock + unidades`). Acepta solo enteros positivos; un producto ajeno responde 404.
- `DELETE /gestion/productos/{id}` da de baja un producto de esa cooperativa (204). La baja es lógica: deja de aparecer en el catálogo, la gestión y los pedidos nuevos, y los pedidos anteriores conservan sus ítems. Un producto ajeno, inexistente o ya dado de baja responde 404.
- `GET /gestion/pedidos?pagina=` lista los pedidos de esa cooperativa, del más nuevo al más antiguo, con comprador, estado, total e ítems con el precio de la compra. Responde 403 al comprador.
- `PATCH /gestion/pedidos/{id}` con `{"estado": "preparado"}` o `{"estado": "entregado"}` avanza un pedido de esa cooperativa. Solo permite recibido → preparado → entregado y guarda la fecha de entrega; saltar, retroceder o repetir responde 409 sin cambios, y un pedido ajeno, 404.
- `GET /gestion/ventas?mes=AAAA-MM` suma por producto los pedidos entregados de esa cooperativa en ese mes, según la fecha de entrega en hora de Argentina y con el precio de la compra. Sin ventas devuelve `ventas: []` y un `mensaje`.
- `npm run crear-usuario` crea cuentas de cooperativa o de comprador desde la consola.

Para instalar, preparar PostgreSQL, iniciar el servidor y ejecutar las pruebas, seguí el [README principal](../README.md).