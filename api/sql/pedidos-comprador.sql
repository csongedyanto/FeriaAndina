-- HU-06: el pedido guarda el comprador de la sesión, empieza en estado recibido
-- y cada ítem guarda el precio unitario del momento de la compra.
-- Se ejecuta una sola vez, después de productos-baja.sql.
-- Los pedidos anteriores quedan sin comprador (NULL) y sus ítems toman el precio
-- actual del producto, porque la base no guardaba el precio de la compra.
BEGIN;

ALTER TABLE pedidos ADD COLUMN comprador_id integer REFERENCES usuarios(id);

ALTER TABLE pedidos DROP CONSTRAINT pedidos_estado_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_check
    CHECK (estado IN ('pendiente', 'recibido', 'preparado'));
ALTER TABLE pedidos ALTER COLUMN estado SET DEFAULT 'recibido';

ALTER TABLE items_pedido ADD COLUMN precio_unitario numeric(12, 2);
UPDATE items_pedido AS item
   SET precio_unitario = producto.precio
  FROM productos AS producto
 WHERE producto.id = item.producto_id;
ALTER TABLE items_pedido ALTER COLUMN precio_unitario SET NOT NULL;
ALTER TABLE items_pedido ADD CONSTRAINT items_pedido_precio_unitario_check
    CHECK (precio_unitario >= 0);

COMMIT;
