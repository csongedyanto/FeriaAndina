import { parseArgs } from 'node:util';
import { Pool } from 'pg';
import { IngresoCancelado, leerClaveOculta } from './sesiones/consola.js';
import { crearUsuario, ErrorUsuario } from './sesiones/sesiones.servicio.js';

const USO = 'Uso: npm --prefix api run crear-usuario -- --email <email> --rol <cooperativa|comprador> [--cooperativa <id>]';

async function principal(): Promise<number> {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      rol: { type: 'string' },
      cooperativa: { type: 'string' },
    },
  });

  if (!values.email || !values.rol) {
    console.error(USO);
    return 1;
  }
  const cooperativaId = values.cooperativa === undefined ? undefined : Number(values.cooperativa);
  if (cooperativaId !== undefined && (!Number.isSafeInteger(cooperativaId) || cooperativaId <= 0)) {
    console.error('El ID de cooperativa debe ser un entero positivo.');
    return 1;
  }
  if (!process.env.DATABASE_URL) {
    console.error('Configurá DATABASE_URL antes de crear usuarios.');
    return 1;
  }

  const clave = await leerClaveOculta(process.stdin, process.stdout, 'Clave: ');
  const repeticion = await leerClaveOculta(process.stdin, process.stdout, 'Repetí la clave: ');
  if (clave !== repeticion) {
    console.error('Las claves no coinciden.');
    return 1;
  }

  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const usuario = await crearUsuario(db, {
      email: values.email,
      clave,
      rol: values.rol,
      cooperativaId,
    });
    const vinculo = usuario.rol === 'cooperativa' ? ` de la cooperativa ${usuario.cooperativaId}` : '';
    console.log(`Cuenta ${usuario.rol}${vinculo} creada para ${usuario.email} (id ${usuario.id}).`);
    return 0;
  } finally {
    await db.end();
  }
}

principal().then(
  (codigo) => {
    process.exitCode = codigo;
  },
  (error: unknown) => {
    if (error instanceof ErrorUsuario || error instanceof IngresoCancelado) {
      console.error(error.message);
    } else {
      console.error('No se pudo crear la cuenta por un error interno.');
    }
    process.exitCode = 1;
  },
);
