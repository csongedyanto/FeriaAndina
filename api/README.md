# FeriaAndina - API

Backend de la aplicación desarrollado con Node.js, Express y PostgreSQL.

## Listar productos

`GET /productos?cooperativaId=3&pagina=2` devuelve una lista JSON con
`id`, `nombre`, `precio`, `stock` y `categoria`. La ruta requiere un
`cooperativaId` entero positivo. `pagina` es un entero positivo que por
defecto vale 1. Cada página contiene hasta 20 productos ordenados por nombre e ID.

- **200** con la lista. Si no hay productos en la página, devuelve `[]`.
- **400** con `{ "error": "cooperativaId inválido" }` o
  `{ "error": "pagina inválida" }` cuando los parámetros son inválidos.
- **500** con `{ "error": "Error interno del servidor" }` ante un fallo interno.

## Probar y ejecutar

Desde `api/`, con Node.js 18 o superior:

```sh
npm ci
npm test
```

Supertest envía solicitudes a la aplicación con una conexión de prueba.
No hace falta instalar PostgreSQL para correr esos tests.

Para iniciar el servidor, ejecutá `sql/productos.sql` una sola vez en una
base PostgreSQL de desarrollo y configurá `DATABASE_URL` con su conexión.
Luego, ejecutá `npm start` tras compilar con `npm run build`. El servidor
escucha en el puerto 3000 por defecto.

```sh
curl 'http://localhost:3000/productos?cooperativaId=3'
```
