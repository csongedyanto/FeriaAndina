import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Pool } from 'pg';

/** Scripts de instalación del Módulo 5, sin las migraciones del Módulo 6. */
export const SQL_BASE = ['productos.sql', 'pedidos.sql', 'usuarios.sql'];

/** Migraciones del Módulo 6, en el orden en que se aplican después de SQL_BASE. */
export const MIGRACIONES = ['productos-baja.sql', 'pedidos-comprador.sql', 'pedidos-estados.sql'];

export async function leerSql(archivo: string) {
  return readFile(join(__dirname, '..', '..', 'sql', archivo), 'utf8');
}

export async function aplicarSql(db: Pick<Pool, 'query'>, archivos: string[]) {
  for (const archivo of archivos) {
    await db.query(await leerSql(archivo));
  }
}

/** Instala el esquema completo desde cero, como indica el README. */
export function instalarEsquema(db: Pick<Pool, 'query'>) {
  return aplicarSql(db, [...SQL_BASE, ...MIGRACIONES]);
}
