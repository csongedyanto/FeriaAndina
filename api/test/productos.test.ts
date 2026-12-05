import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { crearApp } from '../src/app.js';
import type { Producto } from '../src/productos/productos.servicio.js';

test('GET /productos filtra por cooperativa y pagina de a 20', async () => {
  const producto: Producto = {
    id: 21,
    nombre: 'Poncho',
    precio: 45000,
    stock: 3,
    categoria: 'Textil',
  };
  const consultas: Array<{ sql: string; parametros: Array<number | string> }> = [];
  const app = crearApp({
    async query(sql, parametros) {
      consultas.push({ sql, parametros });
      return { rows: [producto] };
    },
  });

  await request(app).get('/productos?cooperativaId=3&pagina=2')
    .expect(200, [producto]);

  assert.equal(consultas.length, 1);
  assert.deepEqual(consultas[0].parametros, [3, 20, 20]);
  assert.match(consultas[0].sql, /SELECT id, nombre, precio::double precision AS precio, stock, categoria\s+FROM productos/);
  assert.match(consultas[0].sql, /WHERE cooperativa_id = \$1 AND dado_de_baja_en IS NULL\s+ORDER BY nombre, id\s+LIMIT \$2 OFFSET \$3/);
});

test('usa la primera página si pagina no se envía y devuelve una lista vacía si no hay productos', async () => {
  const app = crearApp({
    async query(_sql, parametros) {
      assert.deepEqual(parametros, [3, 20, 0]);
      return { rows: [] };
    },
  });

  await request(app).get('/productos?cooperativaId=3').expect(200, []);
});

const solicitudesInvalidas = [
  ['/productos', 'cooperativaId inválido'],
  ['/productos?cooperativaId=abc', 'cooperativaId inválido'],
  ['/productos?cooperativaId=3&pagina=0', 'pagina inválida'],
  ['/productos?cooperativaId=3&pagina=', 'pagina inválida'],
  ['/productos?cooperativaId=3&pagina=1&pagina=2', 'pagina inválida'],
];

for (const [ruta, error] of solicitudesInvalidas) {
  test(`devuelve 400 sin consultar la base para ${ruta}`, async () => {
    const app = crearApp({
      async query() {
        assert.fail('Una solicitud inválida no debe consultar la base');
      },
    });

    await request(app).get(ruta).expect(400, { error });
  });
}
