# Bitácora M5 · Feria Andina se verifica sola

## README

- Qué falló al seguirlo en limpio: `npm ci` terminó bien en `api` y `web`. El catálogo mostró un error de conexión mientras la API no estaba disponible en el puerto 3000. Después de iniciar la API, el navegador tampoco pudo abrir el frontend en `localhost:5173`.
- Qué corregí: el README ahora indica que la API y el frontend deben quedar abiertos en terminales separadas. Agregué una comprobación directa de la API y configuré el arranque de Vite con `--host 127.0.0.1`. Desde el clon limpio pude ver los dos productos del catálogo y ejecutar las pruebas. Pasaron 15 tests en la API y 6 en el frontend.

## OpenAPI

- Diferencias que encontró la comparación: el diseño del Módulo 2 incluía consultar un pedido por ID y cambiar su estado. Esas operaciones todavía no están implementadas. `docs/openapi.yaml` documenta las dos rutas que sí existen: `GET /productos` y `POST /pedidos`. El catálogo devuelve hasta 20 productos por página. La creación de pedidos devuelve `201` con el `id` e incluye los errores `400`, `404`, `409` y `500` según el código.

## PR y versión

- PR: pendiente de abrir.
- Versión nueva y por qué (SemVer): `1.1.0`, tomando `1.0.0` como punto de partida. Se agregó la creación de pedidos y se mantuvo el contrato de consulta de productos. Es un incremento menor porque incorpora una función compatible con la versión anterior.

## Pipeline

- Corrida en rojo: pendiente de ejecutar y registrar qué test rompí.
- Corrida en verde: pendiente de ejecutar después de restaurar el test.

## Automatizaciones

| Tarea | Script o IA | Por qué |
|---|---|---|
| Ejecutar lint y tests | Script de npm `check`, pendiente de verificar | Permite ejecutar las mismas comprobaciones en la terminal y en CI. |
| Preparar la descripción del PR | Comando de IA `/describir-pr`, pendiente de crear y usar | Ayuda a incluir qué cambia, por qué, cómo probarlo y qué riesgos revisar. |

- Lo que decidí no automatizar: pendiente de completar.