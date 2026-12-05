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
  throw new Error('Configurá DATABASE_URL_TEST para ejecutar los tests de pedidos.');
}

const esquema = `pedidos_test_${randomUUID().replace(/-/g, '')}`;
const db = new Pool({
  connectionString: url,
  options: `-c search_path=${esquema}`,
});
const app = crearApp(db, db, db);
const clave = randomBytes(12).toString('base64url');
const NO_AUTENTICADO = { error: 'Sesión ausente, inválida o vencida' };
let esquemaCreado = false;
let compradorUno = 0;
let compradorDos = 0;

before(async () => {
  const resultado = await db.query<{ nombre: string }>(
    'SELECT current_database() AS nombre',
  );

  assert.equal(resultado.rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  await instalarEsquema(db);
  await db.query(`INSERT INTO cooperativas (id, nombre) VALUES (3, 'Cooperativa tres'), (4, 'Cooperativa cuatro')`);
  compradorUno = (await crearUsuario(db, { email: 'uno@example.com', clave, rol: 'comprador' })).id;
  compradorDos = (await crearUsuario(db, { email: 'dos@example.com', clave, rol: 'comprador' })).id;
  await crearUsuario(db, { email: 'coop3@example.com', clave, rol: 'cooperativa', cooperativaId: 3 });
});

beforeEach(async () => {
  await db.query(`
    TRUNCATE items_pedido, pedidos, productos RESTART IDENTITY;

    INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria) VALUES
      (3, 'Miel de los Valles', 3500, 2, 'Alimentos'),
      (3, 'Dulce de cayote', 2800.5, 5, 'Alimentos'),
      (4, 'Poncho', 45000, 1, 'Textil');
  `);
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

function enviar(cuerpo: object, token?: string) {
  const solicitud = request(app).post('/pedidos');
  return (token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud).send(cuerpo);
}

async function enviarPedido(cantidad: number, email = 'uno@example.com') {
  return enviar({ cooperativaId: 3, items: [{ productoId: 1, cantidad }] }, await tokenDe(email));
}

async function verificarQueNoHuboCambios() {
  const productos = await db.query('SELECT stock FROM productos ORDER BY id');
  const pedidos = await db.query('SELECT id FROM pedidos');
  const items = await db.query('SELECT id FROM items_pedido');

  assert.deepEqual(productos.rows.map((fila) => fila.stock), [2, 5, 1]);
  assert.equal(pedidos.rows.length, 0);
  assert.equal(items.rows.length, 0);
}

describe('POST /pedidos con sesión', () => {
  test('sin sesión o con un token inválido responde 401 sin cambios', async () => {
    const cuerpo = { cooperativaId: 3, items: [{ productoId: 1, cantidad: 1 }] };
    await enviar(cuerpo).expect('WWW-Authenticate', 'Bearer').expect(401, NO_AUTENTICADO);
    await enviar(cuerpo, 'a'.repeat(43)).expect(401, NO_AUTENTICADO);
    await verificarQueNoHuboCambios();
  });

  test('con rol cooperativa responde 403 sin cambios', async () => {
    const cuerpo = { cooperativaId: 3, items: [{ productoId: 1, cantidad: 1 }] };
    await enviar(cuerpo, await tokenDe('coop3@example.com'))
      .expect(403, { error: 'Solo los compradores pueden usar esta ruta' });
    await verificarQueNoHuboCambios();
  });

  test('devuelve 201, guarda comprador, estado recibido y precio unitario, y descuenta stock', async () => {
    const respuesta = await enviar({
      cooperativaId: 3,
      items: [{ productoId: 1, cantidad: 1 }, { productoId: 2, cantidad: 2 }],
    }, await tokenDe('uno@example.com')).expect(201);
    assert.deepEqual(respuesta.body, { id: 1 });

    const pedidos = await db.query('SELECT cooperativa_id, comprador_id, estado FROM pedidos');
    const items = await db.query(
      'SELECT producto_id, cantidad, precio_unitario::text AS precio FROM items_pedido ORDER BY id',
    );
    const productos = await db.query('SELECT stock FROM productos ORDER BY id');

    assert.deepEqual(pedidos.rows, [{ cooperativa_id: 3, comprador_id: compradorUno, estado: 'recibido' }]);
    assert.deepEqual(items.rows, [
      { producto_id: 1, cantidad: 1, precio: '3500.00' },
      { producto_id: 2, cantidad: 2, precio: '2800.50' },
    ]);
    assert.deepEqual(productos.rows.map((fila) => fila.stock), [1, 3, 1]);
  });

  test('el comprador sale de la sesión aunque el body mande compradorId', async () => {
    await enviar(
      { cooperativaId: 3, compradorId: compradorDos, items: [{ productoId: 1, cantidad: 1 }] },
      await tokenDe('uno@example.com'),
    ).expect(201);
    assert.equal((await enviarPedido(1, 'dos@example.com')).status, 201);

    const { rows } = await db.query('SELECT comprador_id FROM pedidos ORDER BY id');
    assert.deepEqual(rows.map((fila) => fila.comprador_id), [compradorUno, compradorDos]);
  });

  test('el precio del ítem no cambia si después se modifica el precio del producto', async () => {
    assert.equal((await enviarPedido(1)).status, 201);
    await db.query('UPDATE productos SET precio = 9999 WHERE id = 1');

    const { rows } = await db.query('SELECT precio_unitario::text AS precio FROM items_pedido');
    assert.deepEqual(rows, [{ precio: '3500.00' }]);
  });

  test('un producto de otra cooperativa responde 400 sin cambios', async () => {
    await enviar(
      { cooperativaId: 3, items: [{ productoId: 1, cantidad: 1 }, { productoId: 3, cantidad: 1 }] },
      await tokenDe('uno@example.com'),
    ).expect(400, { error: 'Uno de los productos pertenece a otra cooperativa' });
    await verificarQueNoHuboCambios();
  });

  test('devuelve 400 si la cantidad es cero', async () => {
    const respuesta = await enviarPedido(0);
    assert.equal(respuesta.status, 400);
    assert.deepEqual(respuesta.body, { error: 'Los datos del pedido son inválidos' });
    await verificarQueNoHuboCambios();
  });

  test('devuelve 409 si el stock es insuficiente, sin crear el pedido ni descontar stock', async () => {
    const respuesta = await enviarPedido(3);
    assert.equal(respuesta.status, 409);
    assert.deepEqual(respuesta.body, { error: 'Stock insuficiente para el producto solicitado' });
    await verificarQueNoHuboCambios();
  });

  test('responde 404 con un producto dado de baja y no crea el pedido ni descuenta stock', async () => {
    await db.query('UPDATE productos SET dado_de_baja_en = now() WHERE id = 1');

    const respuesta = await enviarPedido(1);
    assert.equal(respuesta.status, 404);
    assert.deepEqual(respuesta.body, { error: 'Uno de los productos no existe' });
    await verificarQueNoHuboCambios();
  });

  test('dos compradores que piden a la vez la última unidad: un 201, un 409 y stock cero', async () => {
    const tokens = [await tokenDe('uno@example.com'), await tokenDe('dos@example.com')];
    for (let ronda = 0; ronda < 5; ronda += 1) {
      await db.query('TRUNCATE items_pedido, pedidos; UPDATE productos SET stock = 1 WHERE id = 3');
      const cuerpo = { cooperativaId: 4, items: [{ productoId: 3, cantidad: 1 }] };

      const respuestas = await Promise.all(tokens.map((token) => enviar(cuerpo, token)));

      assert.deepEqual(respuestas.map((respuesta) => respuesta.status).sort(), [201, 409]);
      const stock = await db.query('SELECT stock FROM productos WHERE id = 3');
      assert.equal(stock.rows[0].stock, 0);
      const pedidos = await db.query('SELECT count(*)::int AS cantidad FROM pedidos');
      assert.equal(pedidos.rows[0].cantidad, 1);
    }
  });
});
