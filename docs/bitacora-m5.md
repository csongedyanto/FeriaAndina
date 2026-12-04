# Bitácora M5 · Feria Andina se verifica sola

## README

- Qué falló al seguirlo en limpio: `npm ci` terminó bien en `api` y `web`. El catálogo no pudo consultar la API mientras el puerto 3000 no estaba disponible. Después de iniciar la API, el navegador tampoco pudo abrir el frontend en `localhost:5173`.
- Qué corregí: aclaré que la API y el frontend deben quedar abiertos en terminales separadas, agregué una comprobación directa de la API y cambié el comando de Vite para usar `127.0.0.1`. Desde el clon limpio vi los dos productos del catálogo y pasaron 15 tests de la API y 6 del frontend.

## OpenAPI

- Diferencias que encontró la comparación: el diseño del Módulo 2 incluía consultar un pedido por ID y cambiar su estado. La API actual implementa `GET /productos` y `POST /pedidos`, así que documenté esas dos rutas. Verifiqué la paginación de hasta 20 productos, la respuesta `201` con el ID del pedido y los códigos de error que devuelve el código.

## PR y versión

- PR: [#3 · Automatiza las verificaciones de Feria Andina](https://github.com/csongedyanto/FeriaAndina/pull/3).
- Versión nueva y por qué (SemVer): `1.1.0`. Se agregó la creación de pedidos y se mantuvo el contrato del catálogo de la versión `1.0.0`. Por eso corresponde un incremento menor.

## Pipeline

- Corrida en rojo: [CI #2](https://github.com/csongedyanto/FeriaAndina/actions/runs/47258514515). Cambié a `false` el resultado esperado en el test que acepta un pedido por exactamente el stock disponible.
- Corrida en verde: [CI #3](https://github.com/csongedyanto/FeriaAndina/actions/runs/47258697738). Restauré el resultado esperado a `true` y CI pasó.
- Versiones verificadas en los repositorios oficiales: `actions/checkout` v7.0.1 y `actions/setup-node` v7.1.0. El workflow referencia los commits exactos de esas versiones y usa `contents: read`.

## Automatizaciones

| Tarea | Script o IA | Por qué |
|---|---|---|
| Ejecutar lint y tests | `npm run check` | Permite ejecutar las mismas comprobaciones en una terminal y en GitHub Actions. |
| Preparar la descripción del PR | `/describir-pr` en Copilot | Usé el comando para redactar el PR #3. Antes de publicar, corregí la observación desactualizada sobre OpenAPI y verifiqué que `docs/openapi.yaml` estaba en la rama. |

- Lo que decidí no automatizar: la aprobación del PR. Dejé la revisión de los riesgos y la decisión de fusionar como pasos manuales.