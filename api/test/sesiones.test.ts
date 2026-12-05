import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { Pool } from 'pg';
import request from 'supertest';
import { crearApp } from '../src/app.js';
import { crearUsuario, ErrorUsuario } from '../src/sesiones/sesiones.servicio.js';

const url = process.env.DATABASE_URL_TEST;

if (!url) {
  throw new Error('Configurá DATABASE_URL_TEST para ejecutar los tests de sesiones.');
}

const esquema = `sesiones_test_${randomUUID().replace(/-/g, '')}`;
const db = new Pool({
  connectionString: url,
  options: `-c search_path=${esquema}`,
});
const app = crearApp(db, db, db);
let esquemaCreado = false;

const claveCooperativa = randomBytes(12).toString('base64url');
const claveComprador = randomBytes(12).toString('base64url');
const NO_AUTENTICADO = { error: 'Sesión ausente, inválida o vencida' };
const HORA = 60 * 60 * 1000;

before(async () => {
  const resultado = await db.query<{ nombre: string }>('SELECT current_database() AS nombre');
  assert.equal(resultado.rows[0].nombre, 'feria_andina_test');
  await db.query(`CREATE SCHEMA ${esquema}`);
  esquemaCreado = true;

  await db.query(`
    CREATE TABLE cooperativas (
      id integer PRIMARY KEY,
      nombre text NOT NULL
    );
  `);
  await db.query(await readFile(join(__dirname, '..', '..', 'sql', 'usuarios.sql'), 'utf8'));
});

beforeEach(async () => {
  await db.query(`
    TRUNCATE sesiones, usuarios, cooperativas RESTART IDENTITY;

    INSERT INTO cooperativas (id, nombre)
    VALUES (3, 'Cooperativa de prueba'), (4, 'Otra cooperativa');
  `);
  await crearUsuario(db, {
    email: 'cooperativa@example.com',
    clave: claveCooperativa,
    rol: 'cooperativa',
    cooperativaId: 3,
  });
  await crearUsuario(db, { email: 'comprador@example.com', clave: claveComprador, rol: 'comprador' });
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

function ingresar(cuerpo: object) {
  return request(app).post('/sesiones').send(cuerpo);
}

async function tokenDe(email: string, clave: string): Promise<string> {
  const respuesta = await ingresar({ email, clave }).expect(201);
  return respuesta.body.token;
}

describe('POST /sesiones', () => {
  test('inicia sesión como cooperativa con el cooperativaId del usuario y vence en 8 horas', async () => {
    const antes = Date.now();
    const respuesta = await ingresar({ email: 'cooperativa@example.com', clave: claveCooperativa })
      .expect(201);

    assert.deepEqual(respuesta.body.usuario, {
      id: 1,
      email: 'cooperativa@example.com',
      rol: 'cooperativa',
      cooperativaId: 3,
    });
    assert.match(respuesta.body.token, /^[A-Za-z0-9_-]{43}$/);
    const vencimiento = Date.parse(respuesta.body.expiraEn);
    assert.ok(vencimiento >= antes + 8 * HORA - 60_000);
    assert.ok(vencimiento <= Date.now() + 8 * HORA + 60_000);
  });

  test('inicia sesión como comprador con cooperativaId null', async () => {
    const respuesta = await ingresar({ email: 'comprador@example.com', clave: claveComprador })
      .expect(201);

    assert.deepEqual(respuesta.body.usuario, {
      id: 2,
      email: 'comprador@example.com',
      rol: 'comprador',
      cooperativaId: null,
    });
  });

  test('ignora el rol y el cooperativaId enviados en el body', async () => {
    const respuesta = await ingresar({
      email: 'comprador@example.com',
      clave: claveComprador,
      rol: 'cooperativa',
      cooperativaId: 3,
    }).expect(201);
    assert.equal(respuesta.body.usuario.rol, 'comprador');
    assert.equal(respuesta.body.usuario.cooperativaId, null);

    const actual = await request(app).get('/sesiones/actual')
      .set('Authorization', `Bearer ${respuesta.body.token}`)
      .expect(200);
    assert.deepEqual(actual.body.usuario, respuesta.body.usuario);
  });

  test('acepta el email con mayúsculas y espacios', async () => {
    await ingresar({ email: '  Cooperativa@Example.COM ', clave: claveCooperativa }).expect(201);
  });

  test('responde lo mismo para una clave incorrecta y para un email inexistente', async () => {
    const claveIncorrecta = await ingresar({ email: 'cooperativa@example.com', clave: 'otra-clave' })
      .expect(401);
    const emailInexistente = await ingresar({ email: 'nadie@example.com', clave: claveCooperativa })
      .expect(401);

    assert.deepEqual(claveIncorrecta.body, { error: 'Email o clave incorrectos' });
    assert.deepEqual(emailInexistente.body, claveIncorrecta.body);
    const { rows } = await db.query('SELECT 1 FROM sesiones');
    assert.equal(rows.length, 0);
  });

  const cuerposInvalidos: Array<[string, object | undefined]> = [
    ['sin body', undefined],
    ['email que no es texto', { email: 3, clave: 'clave' }],
    ['email sin arroba', { email: 'cooperativa', clave: 'clave' }],
    ['clave vacía', { email: 'cooperativa@example.com', clave: '' }],
    ['clave de más de 128 caracteres', { email: 'cooperativa@example.com', clave: 'a'.repeat(129) }],
  ];

  for (const [caso, cuerpo] of cuerposInvalidos) {
    test(`responde 400 con ${caso}`, async () => {
      const solicitud = request(app).post('/sesiones');
      await (cuerpo ? solicitud.send(cuerpo) : solicitud).expect(400, { error: 'Email o clave inválidos' });
    });
  }

  test('guarda la clave con scrypt y solo el hash del token', async () => {
    const token = await tokenDe('cooperativa@example.com', claveCooperativa);

    const usuarios = await db.query<{ hash_clave: string }>('SELECT hash_clave FROM usuarios');
    for (const { hash_clave } of usuarios.rows) {
      assert.match(hash_clave, /^scrypt\$/);
      assert.ok(!hash_clave.includes(claveCooperativa) && !hash_clave.includes(claveComprador));
    }

    const sesiones = await db.query<{ hash_token: Buffer }>('SELECT hash_token FROM sesiones');
    assert.equal(sesiones.rows.length, 1);
    assert.deepEqual(sesiones.rows[0].hash_token, createHash('sha256').update(token).digest());
  });
});

describe('GET /sesiones/actual', () => {
  test('devuelve el usuario de la sesión', async () => {
    const token = await tokenDe('cooperativa@example.com', claveCooperativa);

    await request(app).get('/sesiones/actual')
      .set('Authorization', `Bearer ${token}`)
      .expect(200, {
        usuario: { id: 1, email: 'cooperativa@example.com', rol: 'cooperativa', cooperativaId: 3 },
      });
  });

  test('lee el rol y el cooperativaId del usuario en cada solicitud', async () => {
    const token = await tokenDe('cooperativa@example.com', claveCooperativa);
    await db.query('UPDATE usuarios SET cooperativa_id = 4 WHERE id = 1');

    const respuesta = await request(app).get('/sesiones/actual')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(respuesta.body.usuario.cooperativaId, 4);
  });

  const encabezadosInvalidos: Array<[string, string | undefined]> = [
    ['sin encabezado', undefined],
    ['con otro esquema', 'Basic dXN1YXJpbzpjbGF2ZQ=='],
    ['con un token mal formado', 'Bearer no-es-un-token'],
    ['con un token que no existe', `Bearer ${randomBytes(32).toString('base64url')}`],
  ];

  for (const [caso, encabezado] of encabezadosInvalidos) {
    test(`responde 401 ${caso}`, async () => {
      const solicitud = request(app).get('/sesiones/actual');
      await (encabezado ? solicitud.set('Authorization', encabezado) : solicitud)
        .expect('WWW-Authenticate', 'Bearer')
        .expect(401, NO_AUTENTICADO);
    });
  }

  test('responde 401 cuando la sesión venció', async () => {
    const token = await tokenDe('comprador@example.com', claveComprador);
    await db.query("UPDATE sesiones SET expira_en = now() - interval '1 second'");

    await request(app).get('/sesiones/actual')
      .set('Authorization', `Bearer ${token}`)
      .expect(401, NO_AUTENTICADO);
  });
});

describe('DELETE /sesiones/actual', () => {
  test('cierra la sesión y el mismo token deja de servir', async () => {
    const token = await tokenDe('comprador@example.com', claveComprador);
    const otroToken = await tokenDe('comprador@example.com', claveComprador);

    await request(app).delete('/sesiones/actual').set('Authorization', `Bearer ${token}`).expect(204);
    await request(app).get('/sesiones/actual').set('Authorization', `Bearer ${token}`)
      .expect(401, NO_AUTENTICADO);
    await request(app).delete('/sesiones/actual').set('Authorization', `Bearer ${token}`)
      .expect(401, NO_AUTENTICADO);
    await request(app).get('/sesiones/actual').set('Authorization', `Bearer ${otroToken}`).expect(200);
  });

  test('responde 401 sin sesión', async () => {
    await request(app).delete('/sesiones/actual').expect(401, NO_AUTENTICADO);
  });
});

describe('crearUsuario', () => {
  const casos: Array<[string, Parameters<typeof crearUsuario>[1], string]> = [
    ['un email repetido', { email: 'COOPERATIVA@example.com', clave: 'clave-larga', rol: 'cooperativa', cooperativaId: 4 }, 'Ya existe una cuenta con ese email.'],
    ['una cooperativa inexistente', { email: 'nueva@example.com', clave: 'clave-larga', rol: 'cooperativa', cooperativaId: 99 }, 'La cooperativa indicada no existe.'],
    ['una cooperativa sin ID', { email: 'nueva@example.com', clave: 'clave-larga', rol: 'cooperativa' }, 'Una cuenta de cooperativa necesita el ID de su cooperativa.'],
    ['un comprador con cooperativa', { email: 'nueva@example.com', clave: 'clave-larga', rol: 'comprador', cooperativaId: 3 }, 'Una cuenta de comprador no se vincula con una cooperativa.'],
    ['un rol desconocido', { email: 'nueva@example.com', clave: 'clave-larga', rol: 'admin' }, 'El rol debe ser cooperativa o comprador.'],
    ['una clave corta', { email: 'nueva@example.com', clave: 'corta', rol: 'comprador' }, 'La clave debe tener entre 8 y 128 caracteres.'],
  ];

  for (const [caso, datos, mensaje] of casos) {
    test(`rechaza ${caso}`, async () => {
      await assert.rejects(crearUsuario(db, datos), new ErrorUsuario(mensaje));
    });
  }

  test('permite varias cuentas para la misma cooperativa', async () => {
    const usuario = await crearUsuario(db, {
      email: 'segunda@example.com',
      clave: 'clave-larga',
      rol: 'cooperativa',
      cooperativaId: 3,
    });
    assert.deepEqual(usuario, { id: 3, email: 'segunda@example.com', rol: 'cooperativa', cooperativaId: 3 });
  });
});
