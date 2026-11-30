CREATE TABLE productos (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cooperativa_id integer NOT NULL CHECK (cooperativa_id > 0),
    nombre text NOT NULL,
    precio numeric(12, 2) NOT NULL CHECK (precio >= 0),
    stock integer NOT NULL CHECK (stock >= 0),
    categoria text NOT NULL
);

CREATE INDEX productos_cooperativa_nombre_id_idx
    ON productos (cooperativa_id, nombre, id);
