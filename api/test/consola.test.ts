import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { IngresoCancelado, leerClaveOculta } from '../src/sesiones/consola.js';

function crearTerminal() {
  const modos: boolean[] = [];
  const entrada = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode(modo: boolean) {
      modos.push(modo);
    },
  });
  const salida = new PassThrough();
  let mostrado = '';
  salida.on('data', (parte: Buffer) => {
    mostrado += parte.toString('utf8');
  });
  return { entrada, salida, modos, mostrado: () => mostrado };
}

test('lee la clave sin mostrarla y admite borrar caracteres', async () => {
  const terminal = crearTerminal();
  const lectura = leerClaveOculta(terminal.entrada, terminal.salida, 'Clave: ');

  terminal.entrada.write('secretoX\u007f');
  terminal.entrada.write('1\r');

  assert.equal(await lectura, 'secreto1');
  assert.equal(terminal.mostrado(), 'Clave: \n');
  assert.deepEqual(terminal.modos, [true, false]);
});

test('cancela con Ctrl+C', async () => {
  const terminal = crearTerminal();
  const lectura = leerClaveOculta(terminal.entrada, terminal.salida, 'Clave: ');

  terminal.entrada.write('abc\u0003');

  await assert.rejects(lectura, IngresoCancelado);
  assert.deepEqual(terminal.modos, [true, false]);
});

test('lee una línea cuando la entrada no es una terminal', async () => {
  const entrada = new PassThrough();
  const lectura = leerClaveOculta(entrada, new PassThrough(), 'Clave: ');

  entrada.end('desde-tuberia\n');

  assert.equal(await lectura, 'desde-tuberia');
});

test('lee la clave y su repetición cuando llegan juntas por una tubería', async () => {
  const entrada = new PassThrough();
  entrada.end('primera\r\nsegunda\n');

  assert.equal(await leerClaveOculta(entrada, new PassThrough(), 'Clave: '), 'primera');
  assert.equal(await leerClaveOculta(entrada, new PassThrough(), 'Repetí la clave: '), 'segunda');
});
