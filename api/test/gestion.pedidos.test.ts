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
        entregadoEn: null,
        comprador: 'dos@example.com',
        total: 10501.5,
        items: [{ productoId: 2, nombre: 'Miel de los Valles', cantidad: 3, precioUnitario: 3500.5 }],
      },
      {
        id: 1,
        estado: 'recibido',
        entregadoEn: null,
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
        entregadoEn: null,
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

function avanzar(id: number | string, cuerpo: object, token?: string) {
  const solicitud = request(app).patch(`/gestion/pedidos/${id}`);
  return (token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud).send(cuerpo);
}

async function filaDePedido(id: number) {
  const { rows } = await db.query('SELECT estado, entregado_en FROM pedidos WHERE id = $1', [id]);
  return rows[0];
}

describe('PATCH /gestion/pedidos/{id}', () => {
  test('responde 401 sin sesión y 403 al comprador, sin cambios', async () => {
    const id = await comprar('uno@example.com', 3, [[1, 1]]);
    await avanzar(id, { estado: 'preparado' }).expect(401, NO_AUTENTICADO);
    await avanzar(id, { estado: 'preparado' }, await tokenDe('uno@example.com')).expect(403, SIN_PERMISO);
    assert.deepEqual(await filaDePedido(id), { estado: 'recibido', entregado_en: null });
  });

  test('recibido → preparado → entregado responde 200 y guarda la fecha de entrega', async () => {
    const id = await comprar('uno@example.com', 3, [[1, 2]]);
    const token = await tokenDe('coop3@example.com');

    const preparado = await avanzar(id, { estado: 'preparado' }, token).expect(200);
    assert.equal(preparado.body.estado, 'preparado');
    assert.equal(preparado.body.entregadoEn, null);

    const antes = Date.now();
    const entregado = await avanzar(id, { estado: 'entregado' }, token).expect(200);
    assert.equal(entregado.body.estado, 'entregado');
    assert.equal(entregado.body.total, 5600);
    const fecha = Date.parse(entregado.body.entregadoEn);
    assert.ok(Math.abs(fecha - antes) < 60_000);

    const fila = await filaDePedido(id);
    assert.equal(fila.estado, 'entregado');
    assert.equal(fila.entregado_en.getTime(), fecha);
  });

  const invalidas: Array<[string, string[], string, string]> = [
    ['saltar de recibido a entregado', [], 'entregado', 'El pedido está recibido y no puede pasar a entregado'],
    ['repetir preparado', ['preparado'], 'preparado', 'El pedido está preparado y no puede pasar a preparado'],
    ['retroceder de entregado a preparado', ['preparado', 'entregado'], 'preparado', 'El pedido está entregado y no puede pasar a preparado'],
    ['repetir entregado', ['preparado', 'entregado'], 'entregado', 'El pedido está entregado y no puede pasar a entregado'],
  ];

  for (const [caso, previos, destino, error] of invalidas) {
    test(`responde 409 sin cambios al ${caso}`, async () => {
      const id = await comprar('uno@example.com', 3, [[1, 1]]);
      const token = await tokenDe('coop3@example.com');
      for (const estado of previos) await avanzar(id, { estado }, token).expect(200);
      const antes = await filaDePedido(id);

      await avanzar(id, { estado: destino }, token).expect(409, { error });

      assert.deepEqual(await filaDePedido(id), antes);
    });
  }

  test('un pedido de otra cooperativa y uno inexistente responden el mismo 404 sin cambios', async () => {
    const ajeno = await comprar('uno@example.com', 4, [[3, 1]]);
    const token = await tokenDe('coop3@example.com');

    const respuestaAjeno = await avanzar(ajeno, { estado: 'preparado' }, token).expect(404);
    const inexistente = await avanzar(999999, { estado: 'preparado' }, token).expect(404);

    assert.deepEqual(respuestaAjeno.body, { error: 'Pedido no encontrado' });
    assert.deepEqual(inexistente.body, respuestaAjeno.body);
    assert.deepEqual(await filaDePedido(ajeno), { estado: 'recibido', entregado_en: null });
  });

  for (const cuerpo of [{}, { estado: 'recibido' }, { estado: 'pendiente' }, { estado: 'PREPARADO' }]) {
    test(`responde 400 con el body ${JSON.stringify(cuerpo)}`, async () => {
      const id = await comprar('uno@example.com', 3, [[1, 1]]);
      await avanzar(id, cuerpo, await tokenDe('coop3@example.com'))
        .expect(400, { error: 'El estado debe ser preparado o entregado' });
      assert.deepEqual(await filaDePedido(id), { estado: 'recibido', entregado_en: null });
    });
  }

  test('responde 400 con un id inválido', async () => {
    await avanzar('abc', { estado: 'preparado' }, await tokenDe('coop3@example.com'))
      .expect(400, { error: 'id inválido' });
  });

  test('dos solicitudes simultáneas aplican la transición una sola vez', async () => {
    const id = await comprar('uno@example.com', 3, [[1, 1]]);
    const token = await tokenDe('coop3@example.com');

    const respuestas = await Promise.all([
      avanzar(id, { estado: 'preparado' }, token),
      avanzar(id, { estado: 'preparado' }, token),
    ]);

    assert.deepEqual(respuestas.map((respuesta) => respuesta.status).sort(), [200, 409]);
  });
});

async function entregar(id: number, fecha: string) {
  await db.query(`UPDATE pedidos SET estado = 'entregado', entregado_en = $2 WHERE id = $1`, [id, fecha]);
}

describe('GET /gestion/ventas', () => {
  test('responde 401 sin sesión y 403 al comprador', async () => {
    await pedir('/gestion/ventas?mes=2026-12').expect(401, NO_AUTENTICADO);
    await pedir('/gestion/ventas?mes=2026-12', await tokenDe('uno@example.com')).expect(403, SIN_PERMISO);
  });

  test('suma solo los entregados del mes por producto, con el precio de la compra', async () => {
    const primero = await comprar('uno@example.com', 3, [[1, 2], [2, 1]]);
    const segundo = await comprar('dos@example.com', 3, [[2, 2]]);
    await comprar('uno@example.com', 3, [[1, 5]]);
    const preparado = await comprar('dos@example.com', 3, [[1, 1]]);
    await entregar(primero, '2026-12-10T15:00:00Z');
    await entregar(segundo, '2026-12-20T15:00:00Z');
    await db.query(`UPDATE pedidos SET estado = 'preparado' WHERE id = $1`, [preparado]);
    await db.query('UPDATE productos SET precio = 1 WHERE cooperativa_id = 3');

    await pedir('/gestion/ventas?mes=2026-12', await tokenDe('coop3@example.com')).expect(200, {
      mes: '2026-12',
      ventas: [
        { productoId: 1, nombre: 'Dulce de cayote', unidades: 2, importe: 5600 },
        { productoId: 2, nombre: 'Miel de los Valles', unidades: 3, importe: 10501.5 },
      ],
      total: 16101.5,
      mensaje: null,
    });
  });

  test('usa el mes de entrega en hora de Argentina', async () => {
    const finDeNoviembre = await comprar('uno@example.com', 3, [[1, 1]]);
    const inicioDeDiciembre = await comprar('uno@example.com', 3, [[2, 1]]);
    await entregar(finDeNoviembre, '2026-12-01T02:59:59Z');
    await entregar(inicioDeDiciembre, '2026-12-01T03:00:00Z');
    const token = await tokenDe('coop3@example.com');

    const noviembre = await pedir('/gestion/ventas?mes=2026-11', token).expect(200);
    const diciembre = await pedir('/gestion/ventas?mes=2026-12', token).expect(200);

    assert.deepEqual(noviembre.body.ventas.map((venta: { productoId: number }) => venta.productoId), [1]);
    assert.deepEqual(diciembre.body.ventas.map((venta: { productoId: number }) => venta.productoId), [2]);
  });

  test('cada cooperativa ve solo sus ventas e ignora cooperativaId en la query', async () => {
    await entregar(await comprar('uno@example.com', 4, [[3, 1]]), '2026-12-10T15:00:00Z');
    await entregar(await comprar('uno@example.com', 3, [[1, 1]]), '2026-12-10T15:00:00Z');

    const tres = await pedir('/gestion/ventas?mes=2026-12&cooperativaId=4', await tokenDe('coop3@example.com')).expect(200);
    const cuatro = await pedir('/gestion/ventas?mes=2026-12', await tokenDe('coop4@example.com')).expect(200);

    assert.deepEqual(tres.body.ventas, [{ productoId: 1, nombre: 'Dulce de cayote', unidades: 1, importe: 2800 }]);
    assert.deepEqual(cuatro.body.ventas, [{ productoId: 3, nombre: 'Poncho', unidades: 1, importe: 45000 }]);
  });

  test('un mes sin ventas devuelve la lista vacía con un mensaje', async () => {
    await comprar('uno@example.com', 3, [[1, 1]]);
    await pedir('/gestion/ventas?mes=2026-10', await tokenDe('coop3@example.com')).expect(200, {
      mes: '2026-10',
      ventas: [],
      total: 0,
      mensaje: 'No hubo ventas en este mes.',
    });
  });

  for (const consulta of ['', '?mes=2026-13', '?mes=2026-1', '?mes=diciembre', '?mes=2026-12-01']) {
    test(`responde 400 con ${consulta || 'sin mes'}`, async () => {
      await pedir(`/gestion/ventas${consulta}`, await tokenDe('coop3@example.com'))
        .expect(400, { error: 'El mes debe tener el formato AAAA-MM' });
    });
  }
});
