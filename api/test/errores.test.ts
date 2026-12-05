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
