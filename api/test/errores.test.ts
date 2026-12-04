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