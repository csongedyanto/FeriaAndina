import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app.js';
import { crearUsuario } from '../src/sesiones/sesiones.servicio.js';
import { instalarEsquema } from './esquema.js';

const url = process.env.DATABASE_URL_TEST;

if (!url) {
  throw new Error('Configurá DATABASE_URL_TEST para ejecutar los tests de gestión de pedidos.');
}

const esquema = `gestion_pedidos_test_${randomUUID().replace(/-/g, '')}`;
const db = new Pool({ connectionString: url, options: `-c search_path=${esquema}` });
const app = crearApp(db, db, db);
const clave = randomBytes(12).toString('base64url');
const NO_AUTENTICADO = { error: 'Sesión ausente, inválida o vencida' };
const SIN_PERMISO = { error: 'Solo las cooperativas pueden usar esta ruta' };
const tokens = new Map<string, string>();
let esquemaCreado = false;

before(async () => {
  const { rows } = await db.query<{ nombre: string }>('SELECT current_database() AS nombre');
  assert.equal(rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;
  await instalarEsquema(db);

  await db.query(`INSERT INTO cooperativas (id, nombre) VALUES (3, 'Cooperativa tres'), (4, 'Cooperativa cuatro')`);
  await crearUsuario(db, { email: 'coop3@example.com', clave, rol: 'cooperativa', cooperativaId: 3 });
  await crearUsuario(db, { email: 'coop4@example.com', clave, rol: 'cooperativa', cooperativaId: 4 });
  await crearUsuario(db, { email: 'uno@example.com', clave, rol: 'comprador' });
  await crearUsuario(db, { email: 'dos@example.com', clave, rol: 'comprador' });
});

beforeEach(async () => {
  await db.query(`
    TRUNCATE items_pedido, pedidos, productos RESTART IDENTITY;
    INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria) VALUES
      (3, 'Dulce de cayote', 2800, 10, 'Alimentos'),
      (3, 'Miel de los Valles', 3500.5, 10, 'Alimentos'),
      (4, 'Poncho', 45000, 10, 'Textil');
  `);
});

after(async () => {
  try {
    if (esquemaCreado) await db.query(`DROP SCHEMA ${esquema} CASCADE`);
  } finally {
    await db.end();
  }
});

async function tokenDe(email: string): Promise<string> {
  const guardado = tokens.get(email);
  if (guardado) return guardado;
  const respuesta = await request(app).post('/sesiones').send({ email, clave }).expect(201);
  tokens.set(email, respuesta.body.token);
  return respuesta.body.token;
}

async function comprar(email: string, cooperativaId: number, items: Array<[number, number]>) {
  const respuesta = await request(app).post('/pedidos')
    .set('Authorization', `Bearer ${await tokenDe(email)}`)
    .send({ cooperativaId, items: items.map(([productoId, cantidad]) => ({ productoId, cantidad })) })
    .expect(201);
  return respuesta.body.id as number;
}

function pedir(ruta: string, token?: string) {
  const solicitud = request(app).get(ruta);
  return token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud;
}

describe('GET /gestion/pedidos', () => {
  test('responde 401 sin sesión o con token inválido', async () => {
    await pedir('/gestion/pedidos').expect('WWW-Authenticate', 'Bearer').expect(401, NO_AUTENTICADO);
    await pedir('/gestion/pedidos', 'a'.repeat(43)).expect(401, NO_AUTENTICADO);
  });

  test('responde 403 al comprador', async () => {
    await pedir('/gestion/pedidos', await tokenDe('uno@example.com')).expect(403, SIN_PERMISO);
  });

  test('cada cooperativa ve solo sus pedidos, con ítems, cantidades, precio de compra y estado', async () => {
    await comprar('uno@example.com', 3, [[1, 2], [2, 1]]);
    await comprar('dos@example.com', 4, [[3, 1]]);
    await comprar('dos@example.com', 3, [[2, 3]]);

    await pedir('/gestion/pedidos', await tokenDe('coop3@example.com')).expect(200, [
      {
        id: 3,
        estado: 'recibido',
        comprador: 'dos@example.com',
        total: 10501.5,
        items: [{ productoId: 2, nombre: 'Miel de los Valles', cantidad: 3, precioUnitario: 3500.5 }],
      },
      {
        id: 1,
        estado: 'recibido',
        comprador: 'uno@example.com',
        total: 9100.5,
        items: [
          { productoId: 1, nombre: 'Dulce de cayote', cantidad: 2, precioUnitario: 2800 },
          { productoId: 2, nombre: 'Miel de los Valles', cantidad: 1, precioUnitario: 3500.5 },
        ],
      },
    ]);
    await pedir('/gestion/pedidos', await tokenDe('coop4@example.com')).expect(200, [
      {
        id: 2,
        estado: 'recibido',
        comprador: 'dos@example.com',
        total: 45000,
        items: [{ productoId: 3, nombre: 'Poncho', cantidad: 1, precioUnitario: 45000 }],
      },
    ]);
  });

  test('ignora cooperativaId en la query', async () => {
    await comprar('uno@example.com', 4, [[3, 1]]);
    await pedir('/gestion/pedidos?cooperativaId=4', await tokenDe('coop3@example.com')).expect(200, []);
  });

  test('conserva el precio de compra y los ítems de productos modificados o dados de baja', async () => {
    await comprar('uno@example.com', 3, [[1, 1]]);
    const token = await tokenDe('coop3@example.com');
    await request(app).patch('/gestion/productos/1').set('Authorization', `Bearer ${token}`)
      .send({ precio: 9999 }).expect(200);
    await request(app).delete('/gestion/productos/1').set('Authorization', `Bearer ${token}`).expect(204);

    const respuesta = await pedir('/gestion/pedidos', token).expect(200);
    assert.deepEqual(respuesta.body[0].items, [
      { productoId: 1, nombre: 'Dulce de cayote', cantidad: 1, precioUnitario: 2800 },
    ]);
  });

  test('pagina de a 20, del más nuevo al más antiguo', async () => {
    await db.query(`
      INSERT INTO pedidos (cooperativa_id) SELECT 3 FROM generate_series(1, 21);
      INSERT INTO items_pedido (pedido_id, producto_id, cantidad, precio_unitario)
      SELECT id, 1, 1, 2800 FROM pedidos;
    `);
    const token = await tokenDe('coop3@example.com');

    const primera = await pedir('/gestion/pedidos', token).expect(200);
    const segunda = await pedir('/gestion/pedidos?pagina=2', token).expect(200);

    assert.equal(primera.body.length, 20);
    assert.equal(primera.body[0].id, 21);
    assert.deepEqual(segunda.body.map((pedido: { id: number }) => pedido.id), [1]);
    assert.equal(segunda.body[0].comprador, null);
  });

  test('responde 400 con una página inválida', async () => {
    await pedir('/gestion/pedidos?pagina=0', await tokenDe('coop3@example.com'))
      .expect(400, { error: 'pagina inválida' });
  });
});
