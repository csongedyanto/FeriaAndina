import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { crearApp } from '../src/app.js';

test('la API registra un mensaje fijo cuando falla una consulta', async (t) => {
  const registro = t.mock.method(console, 'error', () => {});
  const app = crearApp({
    async query() {
      throw new Error('Detalle interno ficticio');
    },
  });

  await request(app)
    .get('/productos?cooperativaId=3')
    .expect(500, { error: 'Error interno del servidor' });

  assert.deepEqual(
    registro.mock.calls.map((llamada) => llamada.arguments),
    ['Error interno del servidor'].map((mensaje) => [mensaje]),
  );
});
const solicitudesDeSesion: Array<[string, (agente: ReturnType<typeof request>) => request.Test]> = [
  ['POST /sesiones', (agente) => agente.post('/sesiones').send({ email: 'a@example.com', clave: 'clave' })],
  ['GET /sesiones/actual', (agente) => agente.get('/sesiones/actual')],
  ['DELETE /sesiones/actual', (agente) => agente.delete('/sesiones/actual')],
];

for (const [nombre, armar] of solicitudesDeSesion) {
  test(`${nombre} responde 500 genérico si falla la base`, async (t) => {
    const registro = t.mock.method(console, 'error', () => {});
    const fallar = async () => {
      throw new Error('Detalle interno ficticio');
    };
    const app = crearApp({ query: fallar }, undefined, { query: fallar });

    const respuesta = await armar(request(app))
      .set('Authorization', `Bearer ${'a'.repeat(43)}`)
      .expect(500, { error: 'Error interno del servidor' });

    assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
    assert.deepEqual(
      registro.mock.calls.map((llamada) => llamada.arguments),
      [['Error interno del servidor']],
    );
  });
}

const rutasDeGestion = ['/gestion/productos', '/gestion/productos/1'];

for (const ruta of rutasDeGestion) {
  test(`GET ${ruta} responde 500 genérico si falla la consulta de la sesión`, async (t) => {
    const registro = t.mock.method(console, 'error', () => {});
    const fallar = async () => {
      throw new Error('Detalle interno ficticio');
    };
    const app = crearApp({ query: fallar }, undefined, { query: fallar });

    const respuesta = await request(app).get(ruta)
      .set('Authorization', `Bearer ${'a'.repeat(43)}`)
      .expect(500, { error: 'Error interno del servidor' });

    assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
    assert.equal(registro.mock.callCount(), 1);
  });

  test(`GET ${ruta} responde 500 genérico si falla la consulta de productos`, async (t) => {
    const registro = t.mock.method(console, 'error', () => {});
    const fila = { id: 1, email: 'coop@example.com', rol: 'cooperativa', cooperativa_id: 3 };
    const app = crearApp(
      {
        async query() {
          throw new Error('Detalle interno ficticio');
        },
      },
      undefined,
      {
        async query<Fila extends object>() {
          return { rows: [fila] as unknown as Fila[] };
        },
      },
    );

    const respuesta = await request(app).get(ruta)
      .set('Authorization', `Bearer ${'a'.repeat(43)}`)
      .expect(500, { error: 'Error interno del servidor' });

    assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
    assert.equal(registro.mock.callCount(), 1);
  });
}

test('POST /gestion/productos responde 500 genérico si falla el INSERT', async (t) => {
  const registro = t.mock.method(console, 'error', () => {});
  const fila = { id: 1, email: 'coop@example.com', rol: 'cooperativa', cooperativa_id: 3 };
  const app = crearApp(
    {
      async query() {
        throw new Error('Detalle interno ficticio');
      },
    },
    undefined,
    {
      async query<Fila extends object>() {
        return { rows: [fila] as unknown as Fila[] };
      },
    },
  );

  const respuesta = await request(app).post('/gestion/productos')
    .set('Authorization', `Bearer ${'a'.repeat(43)}`)
    .send({ nombre: 'Yerba', precio: 100, stock: 1, categoria: 'Alimentos' })
    .expect(500, { error: 'Error interno del servidor' });

  assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
  assert.equal(registro.mock.callCount(), 1);
});

test('PATCH /gestion/productos/{id} responde 500 genérico si falla el UPDATE', async (t) => {
  const registro = t.mock.method(console, 'error', () => {});
  const fila = { id: 1, email: 'coop@example.com', rol: 'cooperativa', cooperativa_id: 3 };
  const app = crearApp(
    {
      async query() {
        throw new Error('Detalle interno ficticio');
      },
    },
    undefined,
    {
      async query<Fila extends object>() {
        return { rows: [fila] as unknown as Fila[] };
      },
    },
  );

  const respuesta = await request(app).patch('/gestion/productos/1')
    .set('Authorization', `Bearer ${'a'.repeat(43)}`)
    .send({ stock: 1 })
    .expect(500, { error: 'Error interno del servidor' });

  assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
  assert.equal(registro.mock.callCount(), 1);
});

test('GET /gestion/pedidos responde 500 genérico si falla la consulta', async (t) => {
  t.mock.method(console, 'error', () => {});
  const fila = { id: 1, email: 'coop@example.com', rol: 'cooperativa', cooperativa_id: 3 };
  let consultas = 0;
  const base = {
    async query<Fila extends object>() {
      consultas += 1;
      if (consultas > 1) throw new Error('Detalle interno ficticio');
      return { rows: [fila] as unknown as Fila[] };
    },
    async connect(): Promise<never> {
      throw new Error('No se usa');
    },
  };
  const app = crearApp(base, base, base);

  const respuesta = await request(app).get('/gestion/pedidos')
    .set('Authorization', `Bearer ${'a'.repeat(43)}`)
    .expect(500, { error: 'Error interno del servidor' });
  assert.ok(!JSON.stringify(respuesta.body).includes('Detalle interno'));
});
