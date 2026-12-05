BEGIN;

CREATE TABLE usuarios (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL CHECK (email = lower(btrim(email)) AND email <> ''),
    hash_clave text NOT NULL,
    rol text NOT NULL CHECK (rol IN ('cooperativa', 'comprador')),
    cooperativa_id integer REFERENCES cooperativas(id),
    CHECK ((rol = 'cooperativa') = (cooperativa_id IS NOT NULL))
);

CREATE UNIQUE INDEX usuarios_email_idx ON usuarios (email);

CREATE TABLE sesiones (
    hash_token bytea PRIMARY KEY,
    usuario_id integer NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    expira_en timestamptz NOT NULL
);

CREATE INDEX sesiones_usuario_idx ON sesiones (usuario_id);

COMMIT;
