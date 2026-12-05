# Feria Andina · API

API de Express y PostgreSQL para consultar productos, crear pedidos e iniciar sesión.

- `GET /productos?cooperativaId=3` lista los productos de una cooperativa.
- `POST /pedidos` crea un pedido y actualiza el stock.
- `POST /sesiones` inicia sesión con email y clave y devuelve un token que vence en 8 horas.
- `GET /sesiones/actual` devuelve el usuario de la sesión enviada en `Authorization: Bearer <token>`.
- `DELETE /sesiones/actual` cierra esa sesión.
- `GET /gestion/productos` lista los productos de la cooperativa de la sesión. Responde 401 sin sesión válida y 403 con rol comprador.
- `POST /gestion/productos` publica un producto en la cooperativa de la sesión. Si el body trae `cooperativaId`, se ignora. Con datos inválidos responde 400 y no guarda nada.
- `GET /gestion/productos/{id}` devuelve un producto de esa cooperativa. Un producto de otra cooperativa responde 404, igual que uno inexistente.
- `npm run crear-usuario` crea cuentas de cooperativa o de comprador desde la consola.

Para instalar, preparar PostgreSQL, iniciar el servidor y ejecutar las pruebas, seguí el [README principal](../README.md).