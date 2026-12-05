import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcularHashClave, verificarClave } from '../src/sesiones/claves.js';

test('verifica la clave correcta y rechaza una incorrecta', async () => {
  const hash = await calcularHashClave('clave-de-prueba');

  assert.match(hash, /^scrypt\$16384\$8\$1\$[^$]+\$[^$]+$/);
  assert.equal(await verificarClave('clave-de-prueba', hash), true);
  assert.equal(await verificarClave('clave-de-prueba!', hash), false);
});

test('usa una sal distinta para cada hash', async () => {
  assert.notEqual(await calcularHashClave('misma-clave'), await calcularHashClave('misma-clave'));
});

test('rechaza hashes con un formato desconocido', async () => {
  for (const hash of ['', 'texto-plano', 'bcrypt$1$2$3$4$5', 'scrypt$0$8$1$c2Fs$aGFzaA==']) {
    assert.equal(await verificarClave('clave', hash), false);
  }
});
