import type { Readable, Writable } from 'node:stream';

type EntradaTerminal = Readable & { isTTY?: boolean; setRawMode?: (modo: boolean) => unknown };

export class IngresoCancelado extends Error {}

export function leerClaveOculta(
  entrada: EntradaTerminal,
  salida: Writable,
  pregunta: string,
): Promise<string> {
  salida.write(pregunta);

  return new Promise((resolver, rechazar) => {
    const esTerminal = entrada.isTTY === true && typeof entrada.setRawMode === 'function';
    let clave = '';

    function terminar(error?: Error) {
      entrada.off('data', alRecibir);
      entrada.off('end', alTerminar);
      if (esTerminal) entrada.setRawMode?.(false);
      entrada.pause();
      salida.write('\n');
      if (error) rechazar(error);
      else resolver(clave);
    }

    function alRecibir(datos: Buffer | string) {
      const caracteres = [...datos.toString('utf8')];
      for (const [posicion, caracter] of caracteres.entries()) {
        if (caracter === '\r' || caracter === '\n') {
          const salto = caracter === '\r' && caracteres[posicion + 1] === '\n' ? 2 : 1;
          const resto = caracteres.slice(posicion + salto).join('');
          terminar();
          if (resto) entrada.unshift(Buffer.from(resto, 'utf8'));
          return;
        }
        if (caracter === '\u0003' || caracter === '\u0004') {
          terminar(new IngresoCancelado('Ingreso cancelado.'));
          return;
        }
        if (caracter === '\u007f' || caracter === '\b') {
          clave = [...clave].slice(0, -1).join('');
        } else {
          clave += caracter;
        }
      }
    }

    function alTerminar() {
      terminar();
    }

    if (esTerminal) entrada.setRawMode?.(true);
    entrada.on('data', alRecibir);
    entrada.on('end', alTerminar);
    entrada.resume();
  });
}
