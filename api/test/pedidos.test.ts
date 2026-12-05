import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app.js';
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
const app = crearApp(db, db);
let esquemaCreado = false;

before(async () => {
  const resultado = await db.query<{ nombre: string }>(
    'SELECT current_database() AS nombre',
  );

  assert.equal(resultado.rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  await instalarEsquema(db);
});

beforeEach(async () => {
  await db.query(`
    TRUNCATE items_pedido, pedidos, productos, sesiones, usuarios, cooperativas RESTART IDENTITY;

    INSERT INTO cooperativas (id, nombre)
    VALUES (3, 'Cooperativa de prueba');

    INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
    VALUES (3, 'Miel de los Valles', 3500, 2, 'Alimentos');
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

function enviarPedido(cantidad: number) {
  return request(app).post('/pedidos').send({
    cooperativaId: 3,
    items: [{ productoId: 1, cantidad }],
  });
}

async function verificarQueNoHuboCambios() {
  const productos = await db.query('SELECT stock FROM productos WHERE id = $1', [1]);
  const pedidos = await db.query('SELECT id FROM pedidos');
  const items = await db.query('SELECT id FROM items_pedido');

  assert.equal(productos.rows[0].stock, 2);
  assert.equal(pedidos.rows.length, 0);
  assert.equal(items.rows.length, 0);
}

test('POST /pedidos devuelve 201, guarda el pedido y descuenta stock', async () => {
  const respuesta = await enviarPedido(1).expect(201);
  assert.deepEqual(respuesta.body, { id: 1 });

  const pedidos = await db.query('SELECT cooperativa_id, estado FROM pedidos WHERE id = $1', [1]);
  const items = await db.query('SELECT producto_id, cantidad FROM items_pedido WHERE pedido_id = $1', [1]);
  const productos = await db.query('SELECT stock FROM productos WHERE id = $1', [1]);

  assert.deepEqual(pedidos.rows, [{ cooperativa_id: 3, estado: 'pendiente' }]);
  assert.deepEqual(items.rows, [{ producto_id: 1, cantidad: 1 }]);
  assert.equal(productos.rows[0].stock, 1);
});

test('POST /pedidos devuelve 400 si la cantidad es cero', async () => {
  await enviarPedido(0).expect(400, { error: 'Los datos del pedido son inválidos' });
  await verificarQueNoHuboCambios();
});

test('POST /pedidos devuelve 409 si el stock es insuficiente', async () => {
  await enviarPedido(3).expect(409, { error: 'Stock insuficiente para el producto solicitado' });
  await verificarQueNoHuboCambios();
});
test('POST /pedidos responde 404 con un producto dado de baja y no crea el pedido ni descuenta stock', async () => {
  await db.query('UPDATE productos SET dado_de_baja_en = now() WHERE id = 1');

  await enviarPedido(1).expect(404, { error: 'Uno de los productos no existe' });

  const pedidos = await db.query('SELECT count(*)::int AS total FROM pedidos');
  const producto = await db.query('SELECT stock FROM productos WHERE id = 1');
  assert.equal(pedidos.rows[0].total, 0);
  assert.equal(producto.rows[0].stock, 2);
});
