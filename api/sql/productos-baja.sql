-- HU-05: baja lógica de productos.
-- Se ejecuta una sola vez, después de productos.sql, pedidos.sql y usuarios.sql,
-- tanto en una base nueva como en una que ya tiene datos.
BEGIN;

ALTER TABLE productos ADD COLUMN dado_de_baja_en timestamptz;

CREATE INDEX productos_activos_cooperativa_nombre_id_idx
    ON productos (cooperativa_id, nombre, id)
    WHERE dado_de_baja_en IS NULL;

COMMIT;
