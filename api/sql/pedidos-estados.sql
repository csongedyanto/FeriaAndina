-- HU-08: estados recibido → preparado → entregado y fecha de entrega.
-- Se ejecuta una sola vez, después de pedidos-comprador.sql.
-- Los pedidos heredados en estado pendiente pasan a recibido.
BEGIN;

UPDATE pedidos SET estado = 'recibido' WHERE estado = 'pendiente';

ALTER TABLE pedidos DROP CONSTRAINT pedidos_estado_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_check
    CHECK (estado IN ('recibido', 'preparado', 'entregado'));

ALTER TABLE pedidos ADD COLUMN entregado_en timestamptz;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_entrega_check
    CHECK ((estado = 'entregado') = (entregado_en IS NOT NULL));

COMMIT;
