# Bitácora M6 · Feria Andina, MVP de la cooperativa

## Qué se implementó

| Issue | Historia | Rama | Rutas |
|---|---|---|---|
| #8 | HU-04 · Editar producto y stock | `hu-04-editar-producto` | `PATCH /gestion/productos/{id}`, `POST /gestion/productos/{id}/stock` |
| #9 | HU-05 · Baja lógica | `hu-05-baja-producto` | `DELETE /gestion/productos/{id}` |
| #10 | HU-06 · Pedido del comprador autenticado | `hu-06-pedido-comprador` | `POST /pedidos` con sesión de comprador |
| #11 | HU-07 · Pedidos de la cooperativa | `hu-07-pedidos-cooperativa` | `GET /gestion/pedidos` |
| #12 | HU-08 · Estado del pedido | `hu-08-estado-pedido` | `PATCH /gestion/pedidos/{id}` |
| #13 | HU-09 · Ventas por mes | `hu-09-ventas-mes` | `GET /gestion/ventas?mes=AAAA-MM` |
| #14 | T-10 · Verificación final | `t-10-verificacion-final` | — |

Cada rama parte de la anterior. En cada historia, el contrato de `docs/openapi.yaml` se cambió en un commit propio antes del código. Las rutas de gestión reutilizan `exigirSesion`, `exigirRol('cooperativa')` y `cooperativaDeSesion`; `POST /pedidos` usa `exigirRol('comprador')` y toma el comprador de la sesión.

## Migraciones

Orden de instalación: `productos.sql`, `pedidos.sql`, `usuarios.sql` y, después, `productos-baja.sql`, `pedidos-comprador.sql` y `pedidos-estados.sql`.

- Desde cero y sobre una base existente: `api/test/migraciones.test.ts` instala el esquema completo en un esquema vacío y, en otro, aplica solo los tres scripts base, carga productos, pedidos `pendiente` y `preparado` con ítems, y después corre las migraciones. Verifica que se conservan las filas, que `pendiente` pasa a `recibido`, que los ítems reciben el precio del producto como `precio_unitario` y que las restricciones nuevas rechazan estados inválidos o un `entregado` sin fecha.
- Repetir una migración falla dentro de su transacción y no deja cambios parciales.
- En las dos instalaciones limpias descriptas abajo, los seis scripts corrieron sin errores con `ON_ERROR_STOP`.

## Instalación limpia con el README

Se clonó la rama en una carpeta nueva y se siguió el README con una base vacía, en Linux con Node 24.23.0 y PostgreSQL 17. Los comandos del README son de PowerShell; se usaron sus equivalentes en bash, y `psql` en lugar de pgAdmin.

- `npm ci` en `api` y `web` terminó sin errores.
- Los seis scripts SQL y los datos de demostración se aplicaron en el orden del README.
- `crear-usuario` creó dos cooperativas (3 y 4) y dos compradores sin mostrar la clave.
- La API quedó escuchando en el puerto 3000 y Vite en `127.0.0.1:5173`.

Primero se hizo sobre el commit previo a «Agregar stock» y, después, sobre el commit final de `t-10-verificacion-final`, con la API en el puerto 3100. En las dos se corrió el recorrido completo por HTTP:

- Alta de un producto con `cooperativaId: 4` en el body: se creó en la cooperativa 3.
- Edición y suma de 3 unidades: 4 + 3 = 7. La cooperativa 4 recibe 404 al editar o sumar stock a ese producto.
- Compra del comprador con `compradorId: 999` en el body: 201 y `comprador_id` de la sesión. Con sesión de cooperativa, 403.
- Después de cambiar el precio del producto, el pedido mantiene el precio de la compra.
- La cooperativa 3 ve su pedido; la 4 ve una lista vacía y recibe 404 al intentar avanzarlo.
- Saltar de recibido a entregado: 409. Recibido → preparado → entregado: 200 y `entregado_en` guardado.
- Ventas del mes: unidades e importes con el precio histórico. La cooperativa 4 recibe una lista vacía con «No hubo ventas en este mes.».
- Baja lógica: 204. El producto sale del catálogo, un pedido nuevo responde 404 y el pedido anterior conserva sus ítems.

## Compra concurrente de la última unidad

- Prueba automatizada en `api/test/pedidos.test.ts`: dos compradores piden a la vez la última unidad, cinco rondas seguidas. En cada ronda hay un 201 y un 409, el stock queda en 0 y se crea un solo pedido.
- Contra el servidor real de la instalación limpia: dos `POST /pedidos` simultáneos por la última unidad de «Miel de los Valles» respondieron 201 y 409 («Stock insuficiente para el producto solicitado»), y la base quedó con stock 0.

## Navegador

Recorrido en Chrome sobre la instalación limpia (API en el puerto 3000 y Vite en `127.0.0.1:5173`), con el commit final de `t-10-verificacion-final`. Se hizo una vez en escritorio (1280 × 800) y otra con un viewport móvil emulado (390 × 844):

- La cooperativa 3 publicó y editó productos. Con «Agregar stock», un producto con stock 5 recibió 3 unidades: la API respondió 200 y quedaron 8 unidades, tanto en la gestión como en el catálogo del comprador. Con `0` y `1.5` apareció el error y la pestaña Network no mostró ninguna solicitud.
- Escritorio: un comprador confirmó un pedido de 2 × $1.750. La cooperativa lo pasó de Recibido a Preparado y después a Entregado, con fecha 4/12/26 22:29 en hora argentina (01:29 UTC en la base). Ventas de diciembre mostró el producto con su importe, y octubre quedó vacío con su mensaje.
- Móvil: un pedido de 1 × $1.750 se confirmó y se marcó como entregado. Ventas de diciembre mostró 3 unidades y $5.250 para ese producto. No hubo contenido cortado ni controles inaccesibles.
- La baja del producto pidió confirmación, y después la ficha ya no apareció en el catálogo.
- Al cerrar sesión e ingresar con la cooperativa 4 en la misma pestaña, esa cuenta no vio productos, pedidos, ventas ni avisos de la cooperativa 3.

Defecto encontrado y corregido: en una primera pasada, al cambiar de cuenta en la misma pestaña, seguían visibles los avisos de alta y edición de la cooperativa anterior. Ahora el estado de gestión, pedidos, ventas y catálogo se reinicia al iniciar, cerrar o vencer la sesión, y una prueba de `App.test.tsx` cubre el caso.

## `npm run check`

| Rama | Tests API | Tests web | Resultado |
|---|---|---|---|
| `hu-04-editar-producto` | 156 | 23 | exit 0 |
| `hu-05-baja-producto` | 167 | 25 | exit 0 |
| `hu-06-pedido-comprador` | 172 | 28 | exit 0 |
| `hu-07-pedidos-cooperativa` | 180 | 30 | exit 0 |
| `hu-08-estado-pedido` | 193 | 32 | exit 0 |
| `hu-09-ventas-mes` | 203 | 34 | exit 0 |
| `t-10-verificacion-final` | 204 | 35 | exit 0 |

Todos con 0 fallas, ESLint sin errores, Node 24.23.0 y PostgreSQL 17.

## CI remota

Workflow `CI` (job «Calidad»: `npm ci` y `npm run check` con PostgreSQL), en verde en los PR hacia `modulo6`:

| PR | Rama | Commit | Corrida |
|---|---|---|---|
| [#19](https://github.com/csongedyanto/FeriaAndina/pull/19) | `hu-04-editar-producto` | `d4420a4` | [47463291244](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463291244) |
| [#20](https://github.com/csongedyanto/FeriaAndina/pull/20) | `hu-05-baja-producto` | `a6963d7` | [47463528075](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463528075) |
| [#21](https://github.com/csongedyanto/FeriaAndina/pull/21) | `hu-06-pedido-comprador` | `edc9703` | [47463541116](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463541116) |
| [#22](https://github.com/csongedyanto/FeriaAndina/pull/22) | `hu-07-pedidos-cooperativa` | `ebcdff8` | [47463551760](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463551760) |
| [#23](https://github.com/csongedyanto/FeriaAndina/pull/23) | `hu-08-estado-pedido` | `5c39bc2` | [47463560247](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463560247) |
| [#24](https://github.com/csongedyanto/FeriaAndina/pull/24) | `hu-09-ventas-mes` | `76efcf3` | [47463570370](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463570370) |
| [#25](https://github.com/csongedyanto/FeriaAndina/pull/25) | `t-10-verificacion-final` | `b3a80c2` | [47463580890](https://github.com/csongedyanto/FeriaAndina/actions/runs/47463580890) |

La corrida original del PR #25 pasó sobre `b3a80c2`. La [corrida del último commit](https://github.com/csongedyanto/FeriaAndina/actions/runs/47464666192), `1b97093`, también terminó en verde. Los PR #19 a #25 se fusionaron en `modulo6`.

### Integración en `main`

| Evento | Commit | Resultado |
|---|---|---|
| PR de `modulo6` a `main` ([#27](https://github.com/csongedyanto/FeriaAndina/pull/27)) | `cd6d6c3` | [CI en verde](https://github.com/csongedyanto/FeriaAndina/actions/runs/47465446414) |
| Push a `main` después del merge del #27 | `4e6d3fb` | [CI en verde](https://github.com/csongedyanto/FeriaAndina/actions/runs/47465609169) |

## Pendiente o no verificado

- Los comandos de PowerShell del README no se ejecutaron en Windows; se verificaron sus equivalentes en Linux.
- La vista móvil se probó con un viewport emulado de 390 × 844 en Chrome, no en un teléfono real.
- La compra concurrente se verificó por API y con la prueba automatizada, no con dos pestañas del navegador.
- Redocly sigue marcando un error `security-defined` en `GET /productos`, que es público a propósito, y avisos por falta de `operationId` y licencia.
- Sigue fuera de alcance limitar los intentos de login.
