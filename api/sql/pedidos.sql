BEGIN;

CREATE TABLE cooperativas (
    id integer PRIMARY KEY,
    nombre text NOT NULL
);

ALTER TABLE productos
    ADD CONSTRAINT productos_cooperativa_fk
    FOREIGN KEY (cooperativa_id) REFERENCES cooperativas(id);

CREATE TABLE pedidos (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cooperativa_id integer NOT NULL REFERENCES cooperativas(id),
    estado text NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'preparado'))
);

CREATE TABLE items_pedido (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pedido_id integer NOT NULL REFERENCES pedidos(id),
    producto_id integer NOT NULL REFERENCES productos(id),
    cantidad integer NOT NULL CHECK (cantidad > 0)
);

COMMIT;