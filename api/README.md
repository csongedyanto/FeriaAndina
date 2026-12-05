# Feria Andina · API

API de Express y PostgreSQL para consultar productos, crear pedidos e iniciar sesión.

- `GET /productos?cooperativaId=3` lista los productos de una cooperativa.
- `POST /pedidos` crea un pedido y actualiza el stock.
- `POST /sesiones` inicia sesión con email y clave y devuelve un token que vence en 8 horas.
- `GET /sesiones/actual` devuelve el usuario de la sesión enviada en `Authorization: Bearer <token>`.
- `DELETE /sesiones/actual` cierra esa sesión.
- `npm run crear-usuario` crea cuentas de cooperativa o de comprador desde la consola.

Para instalar, preparar PostgreSQL, iniciar el servidor y ejecutar las pruebas, seguí el [README principal](../README.md).