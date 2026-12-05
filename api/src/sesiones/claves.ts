import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const COSTO = 16384;
const BLOQUE = 8;
const PARALELISMO = 1;
const LARGO_HASH = 64;
const LARGO_SAL = 16;

function derivar(clave: string, sal: Buffer, opciones: ScryptOptions, largo: number): Promise<Buffer> {
  return new Promise((resolver, rechazar) => {
    scrypt(clave, sal, largo, opciones, (error, derivada) => {
      if (error) rechazar(error);
      else resolver(derivada);
    });
  });
}

export async function calcularHashClave(clave: string): Promise<string> {
  const sal = randomBytes(LARGO_SAL);
  const hash = await derivar(clave, sal, { N: COSTO, r: BLOQUE, p: PARALELISMO }, LARGO_HASH);
  return ['scrypt', COSTO, BLOQUE, PARALELISMO, sal.toString('base64'), hash.toString('base64')].join('$');
}

export async function verificarClave(clave: string, hashGuardado: string): Promise<boolean> {
  const partes = hashGuardado.split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;

  const [N, r, p] = partes.slice(1, 4).map(Number);
  if (![N, r, p].every((valor) => Number.isSafeInteger(valor) && valor > 0)) return false;

  const sal = Buffer.from(partes[4], 'base64');
  const esperado = Buffer.from(partes[5], 'base64');
  if (sal.length === 0 || esperado.length === 0) return false;

  const calculado = await derivar(clave, sal, { N, r, p }, esperado.length);
  return timingSafeEqual(calculado, esperado);
}

let hashFicticio: Promise<string> | undefined;

export function obtenerHashFicticio(): Promise<string> {
  hashFicticio ??= calcularHashClave(randomBytes(LARGO_SAL).toString('base64'));
  return hashFicticio;
}
