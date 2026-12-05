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

before(async () => {
  const resultado = await db.query<{ nombre: string }>('SELECT current_database() AS nombre');
  assert.equal(resultado.rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  await instalarEsquema(db);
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

  test('POST /pedidos exige sesión de comprador desde HU-06', async () => {
    await request(app).post('/pedidos')
      .send({ cooperativaId: 4, items: [{ productoId: 3, cantidad: 1 }] })
      .expect(401, NO_AUTENTICADO);
    await request(app).post('/pedidos')
      .set('Authorization', `Bearer ${await tokenDe('comprador@example.com')}`)
      .send({ cooperativaId: 4, items: [{ productoId: 3, cantidad: 1 }] })
      .expect(201, { id: 1 });
  });
});

async function contarProductos(): Promise<number> {
  const { rows } = await db.query<{ total: number }>('SELECT count(*)::int AS total FROM productos');
  return rows[0].total;
}

const yerba = { nombre: 'Yerba agroecológica', precio: 4200.5, stock: 10, categoria: 'Alimentos' };

function publicar(cuerpo: unknown, token?: string) {
  const solicitud = request(app).post('/gestion/productos');
  return (token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud).send(cuerpo as object);
}

describe('POST /gestion/productos', () => {
  test('responde 401 sin sesión y no guarda nada', async () => {
    await publicar(yerba).expect('WWW-Authenticate', 'Bearer').expect(401, NO_AUTENTICADO);
    await publicar(yerba, randomBytes(32).toString('base64url')).expect(401, NO_AUTENTICADO);
    assert.equal(await contarProductos(), 3);
  });

  test('responde 401 con una sesión vencida y no guarda nada', async () => {
    const token = await tokenDe('coop3@example.com');
    await db.query("UPDATE sesiones SET expira_en = now() - interval '1 second'");

    await publicar(yerba, token).expect(401, NO_AUTENTICADO);
    assert.equal(await contarProductos(), 3);
  });

  test('responde 403 al comprador y no guarda nada', async () => {
    await publicar({ ...yerba, cooperativaId: 3 }, await tokenDe('comprador@example.com'))
      .expect(403, SIN_PERMISO);
    assert.equal(await contarProductos(), 3);
  });

  test('publica en la cooperativa de la sesión e ignora el cooperativaId del body', async () => {
    const token3 = await tokenDe('coop3@example.com');

    const respuesta = await publicar({ ...yerba, cooperativaId: 4 }, token3)
      .expect('Location', '/gestion/productos/4')
      .expect(201);

    const creado = { id: 4, ...yerba };
    assert.deepEqual(respuesta.body, creado);
    const { rows } = await db.query<{ cooperativa_id: number }>('SELECT cooperativa_id FROM productos WHERE id = 4');
    assert.deepEqual(rows, [{ cooperativa_id: 3 }]);

    await pedir('/gestion/productos', token3).expect(200, [cayote, miel, creado]);
    await request(app).get('/productos?cooperativaId=3').expect(200, [cayote, miel, creado]);
    await pedir('/gestion/productos/4', token3).expect(200, creado);

    const token4 = await tokenDe('coop4@example.com');
    await pedir('/gestion/productos', token4).expect(200, [poncho]);
    await request(app).get('/productos?cooperativaId=4').expect(200, [poncho]);
    await pedir('/gestion/productos/4', token4).expect(404, NO_ENCONTRADO);
  });

  test('ignora también el cooperativaId en la query', async () => {
    await publicar(yerba, await tokenDe('coop4@example.com'))
      .query({ cooperativaId: 3 })
      .expect(201);
    const { rows } = await db.query<{ cooperativa_id: number }>('SELECT cooperativa_id FROM productos WHERE id = 4');
    assert.deepEqual(rows, [{ cooperativa_id: 4 }]);
  });

  test('quita los espacios del nombre y la categoría y acepta los límites de la tabla', async () => {
    const token = await tokenDe('coop3@example.com');

    await publicar({ nombre: '  Quinoa  ', precio: 0, stock: 0, categoria: ' Granos ' }, token)
      .expect(201, { id: 4, nombre: 'Quinoa', precio: 0, stock: 0, categoria: 'Granos' });
    await publicar({ nombre: 'Telar', precio: 9_999_999_999.99, stock: 2_147_483_647, categoria: 'Textil' }, token)
      .expect(201, { id: 5, nombre: 'Telar', precio: 9_999_999_999.99, stock: 2_147_483_647, categoria: 'Textil' });
  });

  test('guarda exactos los centavos de un precio cercano al máximo', async () => {
    const token = await tokenDe('coop3@example.com');

    await publicar({ ...yerba, precio: 9_999_999_999.03 }, token)
      .expect(201, { id: 4, ...yerba, precio: 9_999_999_999.03 });
    const { rows } = await db.query<{ precio: string }>('SELECT precio::text AS precio FROM productos WHERE id = 4');
    assert.deepEqual(rows, [{ precio: '9999999999.03' }]);
  });

  const invalidos: Array<[string, unknown, string]> = [
    ['sin body', undefined, 'Los datos del producto son inválidos'],
    ['un arreglo', [yerba], 'Los datos del producto son inválidos'],
    ['sin nombre', { ...yerba, nombre: undefined }, 'El nombre es obligatorio'],
    ['nombre vacío', { ...yerba, nombre: '' }, 'El nombre es obligatorio'],
    ['nombre con solo espacios', { ...yerba, nombre: '   ' }, 'El nombre es obligatorio'],
    ['nombre que no es texto', { ...yerba, nombre: 7 }, 'El nombre es obligatorio'],
    ['precio negativo', { ...yerba, precio: -1 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio como texto', { ...yerba, precio: '100' }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio con 3 decimales', { ...yerba, precio: 1.234 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio con 9 decimales', { ...yerba, precio: 0.000000001 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio mayor que numeric(12,2)', { ...yerba, precio: 10_000_000_000 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio nulo', { ...yerba, precio: null }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['stock negativo', { ...yerba, stock: -1 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['stock no entero', { ...yerba, stock: 1.5 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['stock como texto', { ...yerba, stock: '3' }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['stock mayor que integer', { ...yerba, stock: 2_147_483_648 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['categoría vacía', { ...yerba, categoria: ' ' }, 'La categoría es obligatoria'],
    ['sin categoría', { ...yerba, categoria: undefined }, 'La categoría es obligatoria'],
  ];

  for (const [caso, cuerpo, error] of invalidos) {
    test(`responde 400 y no guarda nada con ${caso}`, async () => {
      const token = await tokenDe('coop3@example.com');
      const solicitud = request(app).post('/gestion/productos').set('Authorization', `Bearer ${token}`);

      await (cuerpo === undefined ? solicitud : solicitud.send(cuerpo as object)).expect(400, { error });
      assert.equal(await contarProductos(), 3);
    });
  }
});

async function filaDeProducto(id: number) {
  const { rows } = await db.query(
    'SELECT cooperativa_id, nombre, precio::text AS precio, stock, categoria FROM productos WHERE id = $1',
    [id],
  );
  return rows[0];
}

function modificar(id: number | string, cuerpo: object, token?: string) {
  const solicitud = request(app).patch(`/gestion/productos/${id}`);
  return (token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud).send(cuerpo);
}

describe('PATCH /gestion/productos/{id}', () => {
  test('responde 401 sin sesión y 403 con rol comprador, sin cambios', async () => {
    const antes = await filaDeProducto(1);
    await modificar(1, { stock: 9 }).expect('WWW-Authenticate', 'Bearer').expect(401, NO_AUTENTICADO);
    await modificar(1, { stock: 9 }, await tokenDe('comprador@example.com')).expect(403, SIN_PERMISO);
    assert.deepEqual(await filaDeProducto(1), antes);
  });

  test('modifica precio y stock de un producto propio y el catálogo muestra los valores nuevos', async () => {
    const token = await tokenDe('coop3@example.com');
    const modificado = { ...cayote, precio: 3100.25, stock: 12 };

    await modificar(1, { precio: 3100.25, stock: 12 }, token).expect(200, modificado);
    await request(app).get('/productos?cooperativaId=3').expect(200, [modificado, miel]);
    await pedir('/gestion/productos/1', token).expect(200, modificado);
  });

  test('cambia solo los campos enviados y quita espacios del nombre y la categoría', async () => {
    const token = await tokenDe('coop3@example.com');

    await modificar(2, { nombre: '  Miel de monte ', categoria: ' Dulces ' }, token)
      .expect(200, { ...miel, nombre: 'Miel de monte', categoria: 'Dulces' });
    await modificar(2, { stock: 0 }, token)
      .expect(200, { ...miel, nombre: 'Miel de monte', categoria: 'Dulces', stock: 0 });
  });

  test('ignora el cooperativaId del body y el producto sigue en su cooperativa', async () => {
    const token = await tokenDe('coop3@example.com');

    await modificar(1, { stock: 7, cooperativaId: 4 }, token).expect(200, { ...cayote, stock: 7 });
    assert.equal((await filaDeProducto(1)).cooperativa_id, 3);
    await pedir('/gestion/productos', await tokenDe('coop4@example.com')).expect(200, [poncho]);
  });

  test('un producto de otra cooperativa y uno inexistente responden el mismo 404 sin cambios', async () => {
    const token = await tokenDe('coop3@example.com');
    const antes = await filaDeProducto(3);

    const ajeno = await modificar(3, { precio: 1, stock: 0 }, token).expect(404);
    const inexistente = await modificar(999999, { precio: 1, stock: 0 }, token).expect(404);

    assert.deepEqual(ajeno.body, NO_ENCONTRADO);
    assert.deepEqual(inexistente.body, ajeno.body);
    assert.deepEqual(await filaDeProducto(3), antes);
  });

  const invalidos: Array<[string, object, string]> = [
    ['stock negativo', { stock: -1 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['stock no entero', { stock: 1.5 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['stock mayor que integer', { stock: 2_147_483_648 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['precio negativo', { precio: -1 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio como texto', { precio: '100' }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio con 3 decimales', { precio: 1.234 }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['precio nulo', { precio: null }, 'El precio debe ser un número entre 0 y 9999999999.99 con hasta 2 decimales'],
    ['nombre vacío', { nombre: ' ' }, 'El nombre es obligatorio'],
    ['categoría que no es texto', { categoria: 5 }, 'La categoría es obligatoria'],
    ['un cambio válido junto a uno inválido', { nombre: 'Otro', stock: -1 }, 'El stock debe ser un número entero entre 0 y 2147483647'],
    ['body vacío', {}, 'Enviá al menos un campo para modificar: nombre, precio, stock o categoría'],
    ['solo cooperativaId', { cooperativaId: 4 }, 'Enviá al menos un campo para modificar: nombre, precio, stock o categoría'],
    ['un arreglo', [{ stock: 1 }], 'Los datos del producto son inválidos'],
  ];

  for (const [caso, cuerpo, error] of invalidos) {
    test(`responde 400 sin cambios con ${caso}`, async () => {
      const antes = await filaDeProducto(1);
      await modificar(1, cuerpo, await tokenDe('coop3@example.com')).expect(400, { error });
      assert.deepEqual(await filaDeProducto(1), antes);
    });
  }

  for (const id of ['abc', '0', '2147483648']) {
    test(`responde 400 con el id ${id}`, async () => {
      await modificar(id, { stock: 1 }, await tokenDe('coop3@example.com')).expect(400, { error: 'id inválido' });
    });
  }
});

function sumarStock(id: number | string, cuerpo: unknown, token?: string) {
  const solicitud = request(app).post(`/gestion/productos/${id}/stock`);
  return (token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud).send(cuerpo as object);
}

describe('POST /gestion/productos/{id}/stock', () => {
  test('con 5 unidades, al agregar 3 quedan 8 y el catálogo lo muestra', async () => {
    await db.query('UPDATE productos SET stock = 5 WHERE id = 1');

    const respuesta = await sumarStock(1, { unidades: 3 }, await tokenDe('coop3@example.com')).expect(200);

    assert.deepEqual(respuesta.body, { ...cayote, stock: 8 });
    assert.equal((await filaDeProducto(1)).stock, 8);
    const catalogo = await request(app).get('/productos?cooperativaId=3').expect(200);
    assert.equal(catalogo.body.find((producto: { id: number }) => producto.id === 1).stock, 8);
  });

  test('responde 401 sin sesión y 403 con rol comprador, sin cambios', async () => {
    await sumarStock(1, { unidades: 3 }).expect(401, NO_AUTENTICADO);
    await sumarStock(1, { unidades: 3 }, await tokenDe('comprador@example.com')).expect(403, SIN_PERMISO);
    assert.equal((await filaDeProducto(1)).stock, cayote.stock);
  });

  test('un producto de otra cooperativa y uno inexistente responden el mismo 404 sin cambios', async () => {
    const token = await tokenDe('coop3@example.com');
    const ajeno = await sumarStock(3, { unidades: 3, cooperativaId: 4 }, token).expect(404);
    const inexistente = await sumarStock(999999, { unidades: 3 }, token).expect(404);
    assert.deepEqual(ajeno.body, NO_ENCONTRADO);
    assert.deepEqual(inexistente.body, NO_ENCONTRADO);
    assert.equal((await filaDeProducto(3)).stock, poncho.stock);
  });

  test('dos sumas simultáneas no se pisan', async () => {
    const token = await tokenDe('coop3@example.com');
    await Promise.all([sumarStock(1, { unidades: 3 }, token), sumarStock(1, { unidades: 2 }, token)]);
    assert.equal((await filaDeProducto(1)).stock, cayote.stock + 5);
  });

  for (const cuerpo of [{}, { unidades: 0 }, { unidades: -1 }, { unidades: 1.5 }, { unidades: '3' }, { unidades: null }, []]) {
    test(`responde 400 sin cambios con ${JSON.stringify(cuerpo)}`, async () => {
      await sumarStock(1, cuerpo, await tokenDe('coop3@example.com'))
        .expect(400, { error: 'Las unidades deben ser un número entero mayor a 0' });
      assert.equal((await filaDeProducto(1)).stock, cayote.stock);
    });
  }

  test('responde 400 sin cambios si el stock resultante supera el máximo', async () => {
    await sumarStock(1, { unidades: 2147483647 }, await tokenDe('coop3@example.com'))
      .expect(400, { error: 'El stock resultante supera el máximo de 2147483647' });
    assert.equal((await filaDeProducto(1)).stock, cayote.stock);
  });

  test('responde 400 con un id inválido', async () => {
    await sumarStock('abc', { unidades: 1 }, await tokenDe('coop3@example.com')).expect(400, { error: 'id inválido' });
  });
});

function darDeBaja(id: number | string, token?: string) {
  const solicitud = request(app).delete(`/gestion/productos/${id}`);
  return token ? solicitud.set('Authorization', `Bearer ${token}`) : solicitud;
}

async function bajaDe(id: number) {
  const { rows } = await db.query<{ baja: boolean }>(
    'SELECT dado_de_baja_en IS NOT NULL AS baja FROM productos WHERE id = $1',
    [id],
  );
  return rows[0]?.baja;
}

describe('DELETE /gestion/productos/{id}', () => {
  test('responde 401 sin sesión y 403 con rol comprador, sin dar de baja', async () => {
    await darDeBaja(1).expect('WWW-Authenticate', 'Bearer').expect(401, NO_AUTENTICADO);
    await darDeBaja(1, await tokenDe('comprador@example.com')).expect(403, SIN_PERMISO);
    assert.equal(await bajaDe(1), false);
  });

  test('da de baja un producto propio: sale del catálogo y de la gestión', async () => {
    const token = await tokenDe('coop3@example.com');

    await darDeBaja(1, token).expect(204, '');

    assert.equal(await bajaDe(1), true);
    await request(app).get('/productos?cooperativaId=3').expect(200, [miel]);
    await pedir('/gestion/productos', token).expect(200, [miel]);
    await pedir('/gestion/productos/1', token).expect(404, NO_ENCONTRADO);
    await modificar(1, { stock: 9 }, token).expect(404, NO_ENCONTRADO);
    await sumarStock(1, { unidades: 3 }, token).expect(404, NO_ENCONTRADO);
    assert.equal((await filaDeProducto(1)).stock, cayote.stock);
  });

  test('conserva el producto y los ítems de pedidos anteriores', async () => {
    await db.query(`
      INSERT INTO pedidos (cooperativa_id) VALUES (3);
      INSERT INTO items_pedido (pedido_id, producto_id, cantidad, precio_unitario) VALUES (1, 1, 2, 2800);
    `);

    await darDeBaja(1, await tokenDe('coop3@example.com')).expect(204);

    const { rows } = await db.query(
      `SELECT i.cantidad, p.nombre FROM items_pedido i JOIN productos p ON p.id = i.producto_id
        WHERE i.pedido_id = 1`,
    );
    assert.deepEqual(rows, [{ cantidad: 2, nombre: 'Dulce de cayote' }]);
  });

  test('un producto ajeno, inexistente o ya dado de baja responde el mismo 404 sin cambios', async () => {
    const token = await tokenDe('coop3@example.com');
    await darDeBaja(2, token).expect(204);

    const ajeno = await darDeBaja(3, token).expect(404);
    const inexistente = await darDeBaja(999999, token).expect(404);
    const repetido = await darDeBaja(2, token).expect(404);

    assert.deepEqual(ajeno.body, NO_ENCONTRADO);
    assert.deepEqual(inexistente.body, ajeno.body);
    assert.deepEqual(repetido.body, ajeno.body);
    assert.equal(await bajaDe(3), false);
    await request(app).get('/productos?cooperativaId=4').expect(200, [poncho]);
  });

  for (const id of ['abc', '0', '2147483648']) {
    test(`responde 400 con el id ${id}`, async () => {
      await darDeBaja(id, await tokenDe('coop3@example.com')).expect(400, { error: 'id inválido' });
    });
  }
});
