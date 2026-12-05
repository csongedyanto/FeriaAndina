import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app.js';
import { crearUsuario } from '../src/sesiones/sesiones.servicio.js';

const url = process.env.DATABASE_URL_TEST;

if (!url) {
  throw new Error('Configurá DATABASE_URL_TEST para ejecutar los tests de gestión.');
}

const esquema = `gestion_test_${randomUUID().replace(/-/g, '')}`;
const db = new Pool({
  connectionString: url,
  options: `-c search_path=${esquema}`,
});
const app = crearApp(db, db, db);
let esquemaCreado = false;

const clave = randomBytes(12).toString('base64url');
const NO_AUTENTICADO = { error: 'Sesión ausente, inválida o vencida' };
const SIN_PERMISO = { error: 'Solo las cooperativas pueden usar esta ruta' };
const NO_ENCONTRADO = { error: 'Producto no encontrado' };

const cayote = { id: 1, nombre: 'Dulce de cayote', precio: 2800, stock: 4, categoria: 'Alimentos' };
const miel = { id: 2, nombre: 'Miel de los Valles', precio: 3500, stock: 2, categoria: 'Alimentos' };
const poncho = { id: 3, nombre: 'Poncho', precio: 45000, stock: 1, categoria: 'Textil' };

async function leerSql(archivo: string) {
  return readFile(join(__dirname, '..', '..', 'sql', archivo), 'utf8');
}

before(async () => {
  const resultado = await db.query<{ nombre: string }>('SELECT current_database() AS nombre');
  assert.equal(resultado.rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  for (const archivo of ['productos.sql', 'pedidos.sql', 'usuarios.sql']) {
    await db.query(await leerSql(archivo));
  }
});

beforeEach(async () => {
  await db.query(`
    TRUNCATE sesiones, usuarios, items_pedido, pedidos, productos, cooperativas RESTART IDENTITY;

    INSERT INTO cooperativas (id, nombre) VALUES (3, 'Cooperativa tres'), (4, 'Cooperativa cuatro');
    INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria) VALUES
      (3, 'Dulce de cayote', 2800, 4, 'Alimentos'),
      (3, 'Miel de los Valles', 3500, 2, 'Alimentos'),
      (4, 'Poncho', 45000, 1, 'Textil');
  `);
  await crearUsuario(db, { email: 'coop3@example.com', clave, rol: 'cooperativa', cooperativaId: 3 });
  await crearUsuario(db, { email: 'coop4@example.com', clave, rol: 'cooperativa', cooperativaId: 4 });
  await crearUsuario(db, { email: 'comprador@example.com', clave, rol: 'comprador' });
});

after(async () => {
  try {
    if (esquemaCreado) {
      await db.query(`DROP SCHEMA ${esquema} CASCADE`);
    }
  } finally {
    await db.end();
  }
});

async function tokenDe(email: string): Promise<string> {
  const respuesta = await request(app).post('/sesiones').send({ email, clave }).expect(201);
  return respuesta.body.token;
}

function pedir(ruta: string, token?: string) {
  const solicitud = request(app).get(ruta);
  return token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud;
}

const rutas = ['/gestion/productos', '/gestion/productos/1', '/gestion/productos/999999'];

describe('sin sesión válida', () => {
  const encabezados: Array<[string, string | undefined]> = [
    ['sin encabezado', undefined],
    ['con otro esquema', 'Basic dXN1YXJpbzpjbGF2ZQ=='],
    ['con un token mal formado', 'Bearer no-es-un-token'],
    ['con un token que no existe', `Bearer ${randomBytes(32).toString('base64url')}`],
  ];

  for (const ruta of rutas) {
    for (const [caso, encabezado] of encabezados) {
      test(`GET ${ruta} responde 401 ${caso}`, async () => {
        const solicitud = request(app).get(ruta);
        await (encabezado ? solicitud.set('Authorization', encabezado) : solicitud)
          .expect('WWW-Authenticate', 'Bearer')
          .expect(401, NO_AUTENTICADO);
      });
    }

    test(`GET ${ruta} responde 401 con una sesión vencida`, async () => {
      const token = await tokenDe('coop3@example.com');
      await db.query("UPDATE sesiones SET expira_en = now() - interval '1 second'");

      await pedir(ruta, token).expect(401, NO_AUTENTICADO);
    });

    test(`GET ${ruta} responde 401 después de cerrar la sesión`, async () => {
      const token = await tokenDe('coop3@example.com');
      await request(app).delete('/sesiones/actual').set('Authorization', `Bearer ${token}`).expect(204);

      await pedir(ruta, token).expect(401, NO_AUTENTICADO);
    });
  }
});

describe('con rol comprador', () => {
  for (const ruta of [...rutas, '/gestion/productos?cooperativaId=3']) {
    test(`GET ${ruta} responde 403`, async () => {
      await pedir(ruta, await tokenDe('comprador@example.com')).expect(403, SIN_PERMISO);
    });
  }
});

describe('GET /gestion/productos', () => {
  test('cada cooperativa recibe solo sus productos', async () => {
    await pedir('/gestion/productos', await tokenDe('coop3@example.com')).expect(200, [cayote, miel]);
    await pedir('/gestion/productos', await tokenDe('coop4@example.com')).expect(200, [poncho]);
  });

  test('ignora el cooperativaId de la query', async () => {
    const token = await tokenDe('coop3@example.com');

    await pedir('/gestion/productos?cooperativaId=4', token).expect(200, [cayote, miel]);
    await pedir('/gestion/productos?cooperativaId=abc', token).expect(200, [cayote, miel]);
  });

  test('lee la cooperativa del usuario en cada solicitud', async () => {
    const token = await tokenDe('coop3@example.com');
    await db.query("UPDATE usuarios SET cooperativa_id = 4 WHERE email = 'coop3@example.com'");

    await pedir('/gestion/productos', token).expect(200, [poncho]);
  });

  test('pagina de a 20 productos de la propia cooperativa', async () => {
    await db.query(`
      INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
      SELECT 3, 'Yerba ' || lpad(n::text, 2, '0'), 100, 1, 'Alimentos' FROM generate_series(1, 19) AS n
    `);
    const token = await tokenDe('coop3@example.com');

    const primera = await pedir('/gestion/productos', token).expect(200);
    assert.equal(primera.body.length, 20);
    const segunda = await pedir('/gestion/productos?pagina=2', token).expect(200);
    assert.deepEqual(segunda.body.map((producto: { nombre: string }) => producto.nombre), ['Yerba 19']);
    await pedir('/gestion/productos?pagina=3', token).expect(200, []);
  });

  for (const pagina of ['0', '-1', 'abc', '1.5']) {
    test(`responde 400 con pagina=${pagina}`, async () => {
      await pedir(`/gestion/productos?pagina=${pagina}`, await tokenDe('coop3@example.com'))
        .expect(400, { error: 'pagina inválida' });
    });
  }
});

describe('GET /gestion/productos/{id}', () => {
  test('devuelve un producto propio', async () => {
    await pedir('/gestion/productos/2', await tokenDe('coop3@example.com')).expect(200, miel);
  });

  test('responde el mismo 404 para un producto ajeno y uno inexistente', async () => {
    const token = await tokenDe('coop3@example.com');

    const ajeno = await pedir('/gestion/productos/3', token).expect(404);
    const inexistente = await pedir('/gestion/productos/999999', token).expect(404);

    assert.deepEqual(ajeno.body, NO_ENCONTRADO);
    assert.deepEqual(inexistente.body, ajeno.body);
    await pedir('/gestion/productos/3', await tokenDe('coop4@example.com')).expect(200, poncho);
  });

  test('ignora el cooperativaId de la query', async () => {
    await pedir('/gestion/productos/3?cooperativaId=4', await tokenDe('coop3@example.com'))
      .expect(404, NO_ENCONTRADO);
  });

  for (const id of ['abc', '0', '1.5', '2147483648']) {
    test(`responde 400 con id ${id}`, async () => {
      await pedir(`/gestion/productos/${id}`, await tokenDe('coop3@example.com'))
        .expect(400, { error: 'id inválido' });
    });
  }
});

describe('rutas públicas sin cambios', () => {
  test('GET /productos sigue siendo público y filtra por la query', async () => {
    await request(app).get('/productos?cooperativaId=4').expect(200, [poncho]);
  });

  test('POST /pedidos sigue funcionando sin sesión', async () => {
    await request(app).post('/pedidos')
      .send({ cooperativaId: 4, items: [{ productoId: 3, cantidad: 1 }] })
      .expect(201, { id: 1 });
  });
});
