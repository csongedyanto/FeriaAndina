# FeriaAndina - Web

Frontend de la aplicación desarrollado con React, TypeScript y Redux Toolkit.

## Ingreso

`App` restaura la sesión guardada o muestra el formulario de ingreso. El slice `sesion`
guarda el usuario y el token, y el token se conserva en `sessionStorage` mientras la
pestaña esté abierta. El comprador ve el catálogo. La cooperativa publica productos con el formulario de alta, los edita con «Editar», suma unidades con «Agregar stock», los da de baja con confirmación, revisa y avanza sus pedidos en la pestaña «Pedidos», consulta sus ventas por mes en «Ventas» y ve
los productos de la cooperativa de su sesión, que pide a `/api/gestion/productos` con el token.
Si esa ruta responde 401, se borra la sesión y vuelve el formulario de ingreso. «Cerrar sesión» borra el token y avisa a la API.

## Catálogo de productos

`Catalogo` recibe el ID de una cooperativa como prop (`<Catalogo cooperativaId={3} />`).
Sus hooks tipados leen y actualizan el slice `catalogo`. El thunk `cargarProductos`
pide la primera página al backend y el slice registra los estados inicial, cargando,
listo y error. La pantalla también informa si la API devuelve una lista vacía.

`TarjetaProducto` muestra el nombre, el precio en pesos argentinos y el stock.
Si el stock es cero, muestra «Sin stock» y oculta el precio, como en el ejemplo
del tema 4 del manual.

## Ejecutar

Desde `web/`, con Node.js 22:

```sh
npm ci
npm test
npm run build
npm run dev
```

En PowerShell, si la ejecución de scripts está deshabilitada, usá `npm.cmd`
en esos comandos. Los tests usan respuestas simuladas y pueden ejecutarse
aunque la API esté apagada.

Para ver productos reales, iniciá en otra terminal el backend del Paso 1 con
su base PostgreSQL (ver [instrucciones de la API](../api/README.md)). Abrí
`http://localhost:5173/?cooperativaId=3`. Si omitís el parámetro, se usa la
cooperativa 3 para la demostración. Vite reenvía `/api/productos` al endpoint
`/productos` del servidor en el puerto 3000. En un despliegue, el servidor
que aloje el frontend debe hacer ese mismo reenvío.
