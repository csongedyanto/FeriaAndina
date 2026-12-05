import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, describe, test } from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app.js';
import { aplicarSql, instalarEsquema, MIGRACIONES, SQL_BASE } from './esquema.js';

const url = process.env.DATABASE_URL_TEST;

if (!url) {
  throw new Error('Configurá DATABASE_URL_TEST para ejecutar los tests de migraciones.');
}

const conexiones: Pool[] = [];
const esquemas: string[] = [];
const control = new Pool({ connectionString: url });

async function esquemaNuevo() {
  const esquema = `migraciones_test_${randomUUID().replace(/-/g, '')}`;
  await control.query(`CREATE SCHEMA ${esquema}`);
  esquemas.push(esquema);
  const db = new Pool({ connectionString: url, options: `-c search_path=${esquema}` });
  conexiones.push(db);
  return db;
}

async function columnas(db: Pool, tabla: string) {
  const { rows } = await db.query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = $1
      ORDER BY column_name`,
    [tabla],
  );
  return rows.map((fila) => fila.column_name);
}

before(async () => {
  const { rows } = await control.query<{ nombre: string }>('SELECT current_database() AS nombre');
  assert.equal(rows[0].nombre, 'feria_andina_test');
});

afterEach(async () => {
  await Promise.all(conexiones.splice(0).map((db) => db.end()));
  for (const esquema of esquemas.splice(0)) {
    await control.query(`DROP SCHEMA ${esquema} CASCADE`);
  }
});

after(async () => {
  await control.end();
});

describe('migraciones del Módulo 6', () => {
  test('desde cero: el README instala el esquema completo y la API funciona', async () => {
    const db = await esquemaNuevo();
    await instalarEsquema(db);

    assert.ok((await columnas(db, 'productos')).includes('dado_de_baja_en'));
    assert.ok((await columnas(db, 'pedidos')).includes('comprador_id'));
    assert.ok((await columnas(db, 'items_pedido')).includes('precio_unitario'));
    assert.ok((await columnas(db, 'pedidos')).includes('entregado_en'));
    await db.query(`
      INSERT INTO cooperativas (id, nombre) VALUES (3, 'Cooperativa tres');
      INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
      VALUES (3, 'Miel', 3500, 2, 'Alimentos');
    `);
    await request(crearApp(db)).get('/productos?cooperativaId=3')
      .expect(200, [{ id: 1, nombre: 'Miel', precio: 3500, stock: 2, categoria: 'Alimentos' }]);
  });

  test('sobre una base existente: conserva productos, pedidos e ítems', async () => {
    const db = await esquemaNuevo();
    await aplicarSql(db, SQL_BASE);
    await db.query(`
      INSERT INTO cooperativas (id, nombre) VALUES (3, 'Cooperativa tres');
      INSERT INTO productos (cooperativa_id, nombre, precio, stock, categoria)
      VALUES (3, 'Miel', 3500, 2, 'Alimentos'), (3, 'Cayote', 2800, 4, 'Alimentos');
      INSERT INTO pedidos (cooperativa_id) VALUES (3);
      INSERT INTO pedidos (cooperativa_id, estado) VALUES (3, 'preparado');
      INSERT INTO items_pedido (pedido_id, producto_id, cantidad) VALUES (1, 1, 2), (1, 2, 1), (2, 2, 1);
    `);

    await aplicarSql(db, MIGRACIONES);

    const productos = await db.query(
      'SELECT id, nombre, stock, dado_de_baja_en FROM productos ORDER BY id',
    );
    assert.deepEqual(productos.rows, [
      { id: 1, nombre: 'Miel', stock: 2, dado_de_baja_en: null },
      { id: 2, nombre: 'Cayote', stock: 4, dado_de_baja_en: null },
    ]);
    const items = await db.query('SELECT pedido_id, producto_id, cantidad FROM items_pedido ORDER BY id');
    assert.deepEqual(items.rows, [
      { pedido_id: 1, producto_id: 1, cantidad: 2 },
      { pedido_id: 1, producto_id: 2, cantidad: 1 },
      { pedido_id: 2, producto_id: 2, cantidad: 1 },
    ]);
    const pedidos = await db.query('SELECT comprador_id, estado, entregado_en FROM pedidos ORDER BY id');
    assert.deepEqual(pedidos.rows, [
      { comprador_id: null, estado: 'recibido', entregado_en: null },
      { comprador_id: null, estado: 'preparado', entregado_en: null },
    ]);
    const precios = await db.query('SELECT precio_unitario::text AS precio FROM items_pedido ORDER BY id');
    assert.deepEqual(precios.rows, [{ precio: '3500.00' }, { precio: '2800.00' }, { precio: '2800.00' }]);
    await assert.rejects(db.query(`UPDATE pedidos SET estado = 'pendiente' WHERE id = 1`));
    await assert.rejects(db.query(`UPDATE pedidos SET estado = 'entregado' WHERE id = 2`));
    await request(crearApp(db)).get('/productos?cooperativaId=3').expect(200).expect((respuesta) => {
      assert.deepEqual(respuesta.body.map((producto: { nombre: string }) => producto.nombre), ['Cayote', 'Miel']);
    });
  });

  test('una migración ya aplicada falla y no deja cambios a medias', async () => {
    const db = await esquemaNuevo();
    await instalarEsquema(db);
    const antes = await columnas(db, 'productos');

    await assert.rejects(aplicarSql(db, MIGRACIONES.slice(0, 1)));

    assert.deepEqual(await columnas(db, 'productos'), antes);
  });
});
