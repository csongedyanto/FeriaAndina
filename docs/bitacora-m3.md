# Bitácora M3 · Catálogo de Feria Andina

## Herramienta usada

Usé Codex en ChatGPT para generar el endpoint, el catálogo, sus tests y la documentación. Apliqué los cambios desde PowerShell, corrí las pruebas en mi computadora y revisé la consulta SQL y los componentes antes de guardar el backend y el frontend en commits separados.

## Decisiones sobre el código de la IA

### 1. Consulta SQL con parámetros y paginación

- **Decisión:** 🟢 Aceptar.
- **Por qué:** Revisé que el código le pase por separado a PostgreSQL el texto de la consulta y los valores. El `SELECT` enumera las cinco columnas que usa el catálogo.
- **Qué cambié:** Conservé la consulta propuesta. Para `cooperativaId=3&pagina=2`, verifiqué que los valores sean `[3, 20, 20]`: cooperativa, límite y cantidad de productos que se saltean. El orden por nombre e ID permite desempatar productos con el mismo nombre.

### 2. Catálogo con Redux y una tarjeta por producto

- **Decisión:** 🟢 Aceptar.
- **Por qué:** Revisé que `useAppDispatch` dispare `cargarProductos` y que `useAppSelector` lea los productos y el estado desde Redux. La lista usa `producto.id` como clave estable aunque cambie el orden de los productos.
- **Qué cambié:** Conservé los hooks tipados y la lógica de la tarjeta. Con stock cero muestra «Sin stock» y oculta el precio, como en el Tema 4 del manual. Con stock disponible, muestra el precio en pesos argentinos y la cantidad.

### 3. Versión de Vitest en el frontend

- **Decisión:** 🟡 Ajustar.
- **Por qué:** Al instalar el frontend, npm informó tres vulnerabilidades relacionadas con Vitest y sus dependencias.
- **Qué cambié:** Actualicé Vitest de `3.2.7` a `4.1.12`. Después de instalar esa versión, npm informó 0 vulnerabilidades, pasaron los 6 tests y el frontend compiló.

## Prueba de los tests

Para comprobar que el test detectara un error real, Codex mostró el precio a propósito en la rama de stock cero y mantuvo el texto «Sin stock». Falló el test «muestra Sin stock y oculta el precio cuando se agota» de `TarjetaProducto.test.tsx`, porque encontró un importe donde esperaba que no apareciera ninguno. Codex restauró el componente y los tests volvieron a pasar. En mi computadora confirmé 7 tests aprobados en la API y 6 en el frontend.

## Lo que sumaría al AGENTS.md

- Validar los parámetros antes de consultar la base. Para las consultas SQL que reciben valores de la solicitud, usar parámetros y enumerar las columnas que necesita el frontend.
- En los tests de componentes, buscar los elementos por rol o texto y cubrir las ramas de la interfaz que cambian lo que ve el usuario.
- Ejecutar los tests y revisar las dependencias agregadas antes de guardar código generado por IA.
