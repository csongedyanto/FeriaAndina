---
name: verificacion-final
description: Verifica el MVP de punta a punta (instalación limpia con el README, recorrido en el navegador en escritorio y celular, concurrencia y CI) y registra la evidencia separando lo verificado de lo pendiente. Usala al cerrar un sprint o antes del PR hacia main.
---

1. Cloná la rama en una carpeta nueva. Seguí el README con una base PostgreSQL vacía: `npm ci`, scripts SQL en orden, `crear-usuario` para dos cooperativas y un comprador, y API y web levantadas.
2. Recorrido en el navegador, en escritorio y en tamaño celular: publicar, comprar, preparar, entregar y ver la venta del mes. Cambiá de cuenta en la misma pestaña y confirmá que no quedan datos ni avisos de la cuenta anterior.
3. Concurrencia: dos compradores piden la última unidad al mismo tiempo. Tiene que haber un 201 y un 409, el stock tiene que quedar en 0 y tiene que crearse un solo pedido.
4. Corré `npm run check` en cada rama entregada.
5. Registrá todo en la bitácora técnica con enlaces a las corridas de CI. Si algo no se pudo verificar (CI remota, Windows, un dispositivo real), dejalo como pendiente.

## Evidencia de uso real

- T-10 (#14, PR #25): instalación limpia en dos commits, recorrido en Chrome a 1280 × 800 y 390 × 844, y compra concurrente por la API y en la prueba automatizada. El recorrido encontró el defecto de avisos entre cuentas, corregido en `f273443`. Ver `docs/bitacora-m6.md`.
