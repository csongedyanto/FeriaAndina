# Plan del Módulo 6 · Feria Andina

Entrega individual. Objetivo: entregar el MVP funcionando, con pruebas, documentación y bitácora.

- Rama por defecto: `main`.
- Base de trabajo: `demo-pedidos`.
- Rama de integración prevista: `modulo6`.

## Equipo y roles

| Persona | Rol(es) | Herramienta de IA principal |
|---|---|---|
| Antonella | Arquitectura, frontend, backend, QA, DevOps y bitácora | Devin |

- **Revisión humana en modalidad individual:** la plantilla pide revisión de otra persona. **Pendiente de confirmación docente.**
- La revisión de Devin u otra IA **no cuenta como revisión humana**.

## Backlog priorizado

Estado de los requisitos al empezar:

| RF | Estado inicial |
|---|---|
| RF1 | Pendiente |
| RF2 | Parcial: existe el catálogo, falta el ABM |
| RF3 | Se pueden hacer pedidos y se valida el stock. Falta asociar cada pedido a un comprador autenticado |
| RF4 | Pendiente |
| RF5 | Pendiente |

Estimación: S (hasta medio día), M (alrededor de 1 día), L (2 días o más). Prioridad P1: obligatoria para cumplir el brief. Alta, edición y baja son obligatorias para completar RF2.

| Orden | ID | Historia | RF | Estimación | Prioridad | Responsable | Sprint | Antes debe estar hecho | Issue |
|---|---|---|---|---|---|---|---|---|---|
| 1 | T-00 | Correr CI en los PR hacia `modulo6` | — | S | P1 | Antonella | 1 | — | [#4](https://github.com/csongedyanto/FeriaAndina/issues/4) |
| 2 | HU-01 | Iniciar sesión con rol | RF1 | M | P1 | Antonella | 1 | T-00 | [#5](https://github.com/csongedyanto/FeriaAndina/issues/5) |
| 3 | HU-02 | Acceder solo a lo de mi cooperativa | RF1 | M | P1 | Antonella | 1 | HU-01 | [#6](https://github.com/csongedyanto/FeriaAndina/issues/6) |
| 4 | HU-03 | Publicar un producto | RF2 | M | P1 | Antonella | 1 | HU-02 | [#7](https://github.com/csongedyanto/FeriaAndina/issues/7) |
| 5 | HU-04 | Modificar un producto y su stock | RF2 | M | P1 | Antonella | 1 | HU-03 | [#8](https://github.com/csongedyanto/FeriaAndina/issues/8) |
| 6 | HU-05 | Dar de baja un producto (baja lógica) | RF2 | S | P1 | Antonella | 1 | HU-03 | [#9](https://github.com/csongedyanto/FeriaAndina/issues/9) |
| 7 | HU-06 | Confirmar el pedido a mi nombre | RF3 | M | P1 | Antonella | 2 | HU-02 | [#10](https://github.com/csongedyanto/FeriaAndina/issues/10) |
| 8 | HU-07 | Ver los pedidos de mi cooperativa | RF4 | M | P1 | Antonella | 2 | HU-06 | [#11](https://github.com/csongedyanto/FeriaAndina/issues/11) |
| 9 | HU-08 | Avanzar el estado de un pedido | RF4 | M | P1 | Antonella | 2 | HU-07 | [#12](https://github.com/csongedyanto/FeriaAndina/issues/12) |
| 10 | HU-09 | Ver ventas por producto y por mes | RF5 | L | P1 | Antonella | 2 | HU-08 | [#13](https://github.com/csongedyanto/FeriaAndina/issues/13) |
| 11 | T-10 | Verificación final del recorrido completo | RF1–RF5 | L | P1 | Antonella | 2 | HU-03 a HU-06, HU-08, HU-09 | [#14](https://github.com/csongedyanto/FeriaAndina/issues/14) |

### Historias y criterios de aceptación

**T-00 · Correr CI en los PR hacia `modulo6`** (tarea)
- [ ] `.github/workflows/ci.yml` se ejecuta en los PR con base `modulo6`, además de `main`.
- [ ] Hay una corrida verde de `npm run check` enlazada en el primer PR hacia `modulo6`.
- [ ] `modulo6` se crea desde `demo-pedidos` y `main` sigue siendo la rama por defecto.

**HU-01 · Iniciar sesión con rol** — Como usuario de una cooperativa o comprador, quiero iniciar sesión con email y contraseña, para usar solo las funciones de mi rol.
- [ ] Con credenciales válidas, la API devuelve un token y el rol, y la web muestra la vista del rol: gestión para la cooperativa y catálogo para el comprador.
- [ ] Con credenciales inválidas responde 401 con un mensaje que no indica qué dato falló. Las contraseñas se guardan con hash.
- [ ] Al cerrar sesión, el token deja de ser válido y la API responde 401.

**HU-02 · Acceder solo a lo de mi cooperativa** — Como cooperativa, quiero que la API me identifique por mi sesión, para que solo yo vea y modifique mis productos y pedidos.
- [ ] Las rutas de gestión responden 401 sin token y 403 si el rol es comprador.
- [ ] El `cooperativa_id` sale de la sesión. Si el body o la query mandan otro, se ignora; lo cubre un test.
- [ ] Pedir o modificar un producto o pedido de otra cooperativa devuelve 404; lo cubre un test de integración con dos cooperativas.

**HU-03 · Publicar un producto** (obligatoria para RF2) — Como cooperativa, quiero publicar un producto con nombre, precio, stock y categoría, para ofrecerlo a los compradores.
- [ ] Con datos válidos responde 201 y el producto aparece en el catálogo de mi cooperativa.
- [ ] Con nombre vacío, precio negativo o stock negativo o no entero responde 400 y no guarda nada.
- [ ] El formulario de la web muestra el error y no envía dos veces el mismo alta.

**HU-04 · Modificar un producto y su stock** (obligatoria para RF2) — Como cooperativa, quiero modificar los datos, el precio y el stock de mis productos, para mantener el catálogo al día.
- [ ] Al modificar un producto propio responde 200 y el catálogo muestra los valores nuevos.
- [ ] Con stock negativo o precio inválido responde 400 sin cambios.
- [ ] Un producto de otra cooperativa devuelve 404 sin cambios.

**HU-05 · Dar de baja un producto** (obligatoria para RF2) — Como cooperativa, quiero dar de baja un producto, para que deje de ofrecerse.
- [ ] La baja es lógica: el producto dado de baja no aparece en el catálogo y no puede entrar en pedidos nuevos.
- [ ] Los pedidos anteriores conservan sus ítems.
- [ ] Un producto de otra cooperativa devuelve 404.

**HU-06 · Confirmar el pedido a mi nombre** — Como comprador, quiero confirmar mi carrito con mi sesión, para que el pedido quede a mi nombre.
- [ ] `POST /pedidos` responde 401 sin sesión y 403 con rol cooperativa.
- [ ] El pedido guarda el `comprador_id` de la sesión, el estado `recibido` y el precio unitario de cada ítem al momento del pedido.
- [ ] Si no alcanza el stock, responde 409 y no crea el pedido ni descuenta stock; se mantiene el test actual.
- Fuera de alcance: conservar el carrito al recargar la página.

**HU-07 · Ver los pedidos de mi cooperativa** — Como cooperativa, quiero ver mis pedidos con sus ítems y su estado, para saber qué preparar.
- [ ] Con sesión de cooperativa, la lista muestra solo sus pedidos, con ítems, cantidades y estado.
- [ ] Otra cooperativa no ve esos pedidos; lo cubre un test con dos cooperativas.
- [ ] Con rol comprador responde 403.

**HU-08 · Avanzar el estado de un pedido** — Como cooperativa, quiero pasar un pedido de recibido a preparado y de preparado a entregado, para informar su avance.
- [ ] Las transiciones recibido → preparado y preparado → entregado responden 200. Al pasar a entregado se guarda la fecha de entrega.
- [ ] Saltear un estado, retroceder o repetir responde 409 sin cambios.
- [ ] Un pedido de otra cooperativa devuelve 404. La migración convierte `pendiente` en `recibido`.

**HU-09 · Ver ventas por producto y por mes** — Como cooperativa, quiero ver mis ventas por producto y por mes, para saber qué vendo y cuándo.
- [ ] Solo suman los pedidos entregados, agrupados por producto y por mes de entrega en hora de Argentina (`America/Argentina/Buenos_Aires`).
- [ ] El importe usa el precio unitario guardado al momento del pedido, no el precio actual del producto.
- [ ] Cada cooperativa ve solo sus ventas (test con dos cooperativas). Los pedidos recibidos o preparados no suman y un mes sin ventas muestra un mensaje vacío.

**T-10 · Verificación final del recorrido completo** (tarea)
- [ ] Recorrido completo en el navegador: la cooperativa publica un producto, un comprador lo compra, la cooperativa avanza el pedido hasta entregado y la venta aparece en el mes. También en tamaño celular.
- [ ] Instalación desde una carpeta limpia siguiendo el README, con la API y la web funcionando.
- [ ] Dos compradores intentan pedir la última unidad: uno recibe 201, el otro 409 y el stock queda en cero.
- [ ] `npm run check` pasa en CI en los PR hacia `modulo6`.
- [ ] La corrida de CI del PR de `modulo6` hacia `main` pasa.
- [ ] La corrida de CI en `main` después del merge pasa.

### Decisiones de producto y técnicas

| Tema | Decisión |
|---|---|
| Ramas | `main` sigue como rama por defecto. Se parte de `demo-pedidos` y se integra en `modulo6`. |
| Baja de productos | Baja lógica, para conservar los ítems de pedidos anteriores. |
| Ventas (RF5) | Pedidos entregados, agrupados por el mes de entrega en hora de Argentina, con el precio unitario del momento del pedido. |
| Autenticación | `node:crypto` (`scrypt` y tokens aleatorios guardados en PostgreSQL), sin dependencias nuevas. Si hace falta una librería, se avisa antes (AGENTS.md). |

## Sprints

| Sprint | Inicio | Cierre | Contenido | Objetivo |
|---|---|---|---|---|
| Sprint 1 · Login, permisos y ABM (RF1 y RF2) | Por definir | Por definir | T-00, HU-01 a HU-05 | Una cooperativa inicia sesión y gestiona solo sus productos: alta, edición y baja. |
| Sprint 2 · Comprador, estados y ventas (RF3 a RF5) | Por definir | Por definir | HU-06 a HU-09 y T-10 | Un comprador autenticado hace un pedido, la cooperativa lo lleva hasta entregado y la venta aparece en el panel del mes. |

### Verificación final

Los resultados se registran cuando existan las corridas.

| Verificación | Resultado |
|---|---|
| CI del PR de `modulo6` hacia `main` | Sin corrida |
| CI en `main` después del merge | Sin corrida |
| Recorrido completo en el navegador (escritorio y celular) | Sin prueba |
| Instalación desde una carpeta limpia | Sin prueba |
| Dos compradores y la última unidad | Sin prueba |

## Acuerdos del equipo

**Ramas y PR**
- Cada issue tiene su rama, creada desde `modulo6`: `hu-0X-descripcion-corta` (o `t-00-...` en las tareas). Su PR apunta a `modulo6`.
- `modulo6` sale de `demo-pedidos`. Al final, un PR de `modulo6` hacia `main` integra el MVP.
- **Enlace PR–issue en los PR hacia `modulo6`:** se vincula a mano desde la sección *Development* del PR y se escribe `Refs #N` en la descripción. GitHub solo cierra issues automáticamente al fusionar en la rama por defecto, así que el issue se cierra a mano después de fusionar en `modulo6`.
- El PR de `modulo6` hacia `main` lista todos los issues con `Refs #N`.
- La descripción del PR sigue `/describir-pr`: qué cambia, por qué, cómo probarlo y riesgos.
- Devin implementa por issue y propone PR, pero no aprueba ni fusiona. Antonella fusiona solo con CI en verde y criterios de aceptación verificados.

**Definición de hecho**
- Todos los criterios de aceptación del issue están marcados.
- `npm run check` pasa en local y en CI.
- `docs/openapi.yaml`, `README.md` y `CHANGELOG.md` están actualizados si cambia la API o la instalación.
- La bitácora registra las decisiones técnicas, el uso de IA y las verificaciones.

**Reglas técnicas (AGENTS.md)**
- TypeScript estricto, sin `any` y con nombres del dominio en español.
- No leer ni editar `.env`.
- No agregar dependencias sin avisar.
- No reorganizar carpetas. Los módulos nuevos siguen el patrón `api/src/<dominio>/`.

**GitHub Project «Feria Andina · M6»** (vinculado a `csongedyanto/FeriaAndina`)
- **Estado: pendiente.**

| Campo | Valores |
|---|---|
| Status | Por hacer, En curso, En revisión, Hecho |
| Estimación | S, M, L |
| Prioridad | P1 |
| Sprint | Sprint 1, Sprint 2 |
| Responsable | Antonella (Assignees) |

Automatizaciones (*Workflows* del Project):

| Evento | Acción |
|---|---|
| Item added to project | Status = Por hacer |
| Auto-add, filtro `is:issue` del repo | Agrega los issues nuevos |
| Item closed | Status = Hecho |
| Pull request merged | Status = Hecho |

Los pasos a **En curso** (al crear la rama) y a **En revisión** (al abrir el PR) se hacen a mano.

## Riesgos y cómo los manejamos

| Riesgo | Cómo lo manejamos |
|---|---|
| CI hoy solo corre en PR hacia `main`. | T-00 lo extiende a `modulo6`. Hasta entonces, `npm run check` en local. |
| Los issues no se cierran solos al fusionar en `modulo6`. | Vincular el PR a mano y cerrar el issue después del merge. La automatización del Project lo pasa a Hecho. |
| El GitHub Project está pendiente. | Hasta crearlo, el seguimiento se hace en los issues #4–#14. |
| La confirmación docente sobre la revisión humana está pendiente. | Mientras tanto, Antonella revisa cada PR con los criterios de aceptación. La revisión de IA no cuenta como humana. |
| Una cooperativa ve o modifica datos de otra. | HU-02 toma la identidad solo de la sesión. Cada historia con datos de cooperativa tiene un test con dos cooperativas. |
| La autenticación necesita librerías nuevas. | Usar `node:crypto` primero y avisar antes de agregar una dependencia. |
| Las ventas cambian si cambia el precio. | Guardar el precio unitario en cada ítem (HU-06) y la fecha de entrega (HU-08). |
| Dos compradores piden la última unidad. | El código ya bloquea las filas (`FOR UPDATE`). La prueba entra en T-10: 201, 409 y stock en cero. |
| El test de pedidos copia el esquema SQL en lugar de leer `api/sql/pedidos.sql`. | Al cambiar el esquema en HU-06 y HU-08, actualizar los dos y verificarlo en la revisión. |
| El alcance del MVP es amplio. | Seguir el orden del backlog y adelantar T-10 a medida que se cierran historias. Sin funcionalidades fuera del brief. |
