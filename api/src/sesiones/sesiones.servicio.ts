import { createHash, randomBytes } from 'node:crypto';
import { calcularHashClave, obtenerHashFicticio, verificarClave } from './claves.js';

export type Rol = 'cooperativa' | 'comprador';

export type Usuario =
  | { id: number; email: string; rol: 'cooperativa'; cooperativaId: number }
  | { id: number; email: string; rol: 'comprador'; cooperativaId: null };

export type SesionCreada = { token: string; expiraEn: string; usuario: Usuario };

type FilaUsuario = {
  id: number;
  email: string;
  rol: string;
  cooperativa_id: number | null;
};

export type BaseSesiones = {
  query: <Fila extends object>(sql: string, parametros: unknown[]) => Promise<{ rows: Fila[] }>;
};

export const DURACION_SESION = '8 hours';
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export class ErrorUsuario extends Error {}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function calcularHashToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

function aUsuario(fila: FilaUsuario): Usuario {
  if (fila.rol === 'cooperativa' && fila.cooperativa_id !== null) {
    return { id: fila.id, email: fila.email, rol: 'cooperativa', cooperativaId: fila.cooperativa_id };
  }
  if (fila.rol === 'comprador' && fila.cooperativa_id === null) {
    return { id: fila.id, email: fila.email, rol: 'comprador', cooperativaId: null };
  }
  throw new Error('Usuario con rol inconsistente');
}

export async function iniciarSesion(
  db: BaseSesiones,
  email: string,
  clave: string,
): Promise<SesionCreada | null> {
  const { rows } = await db.query<FilaUsuario & { hash_clave: string }>(
    `SELECT id, email, rol, cooperativa_id, hash_clave
       FROM usuarios
      WHERE email = $1`,
    [normalizarEmail(email)],
  );
  const fila = rows[0];
  const claveCorrecta = await verificarClave(clave, fila?.hash_clave ?? await obtenerHashFicticio());
  if (!fila || !claveCorrecta) return null;

  const usuario = aUsuario(fila);
  const token = randomBytes(32).toString('base64url');
  const insertada = await db.query<{ expira_en: Date }>(
    `INSERT INTO sesiones (hash_token, usuario_id, expira_en)
     VALUES ($1, $2, now() + $3::interval)
     RETURNING expira_en`,
    [calcularHashToken(token), usuario.id, DURACION_SESION],
  );
  return { token, expiraEn: insertada.rows[0].expira_en.toISOString(), usuario };
}

export function extraerToken(encabezado: string | undefined): string | null {
  const coincidencia = /^Bearer (\S+)$/.exec(encabezado ?? '');
  return coincidencia && FORMATO_TOKEN.test(coincidencia[1]) ? coincidencia[1] : null;
}

export async function buscarSesion(db: BaseSesiones, token: string): Promise<Usuario | null> {
  const { rows } = await db.query<FilaUsuario>(
    `SELECT u.id, u.email, u.rol, u.cooperativa_id
       FROM sesiones s
       JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.hash_token = $1
        AND s.expira_en > now()`,
    [calcularHashToken(token)],
  );
  return rows[0] ? aUsuario(rows[0]) : null;
}

export async function cerrarSesion(db: BaseSesiones, token: string): Promise<void> {
  await db.query('DELETE FROM sesiones WHERE hash_token = $1', [calcularHashToken(token)]);
}

export const LARGO_MINIMO_CLAVE_NUEVA = 8;
export const LARGO_MAXIMO_CLAVE = 128;

export type DatosUsuarioNuevo = {
  email: string;
  clave: string;
  rol: string;
  cooperativaId?: number;
};

export async function crearUsuario(db: BaseSesiones, datos: DatosUsuarioNuevo): Promise<Usuario> {
  const email = normalizarEmail(datos.email);
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254) {
    throw new ErrorUsuario('El email es inválido.');
  }
  if (datos.clave.length < LARGO_MINIMO_CLAVE_NUEVA || datos.clave.length > LARGO_MAXIMO_CLAVE) {
    throw new ErrorUsuario(
      `La clave debe tener entre ${LARGO_MINIMO_CLAVE_NUEVA} y ${LARGO_MAXIMO_CLAVE} caracteres.`,
    );
  }
  if (datos.rol !== 'cooperativa' && datos.rol !== 'comprador') {
    throw new ErrorUsuario('El rol debe ser cooperativa o comprador.');
  }
  if (datos.rol === 'cooperativa' && datos.cooperativaId === undefined) {
    throw new ErrorUsuario('Una cuenta de cooperativa necesita el ID de su cooperativa.');
  }
  if (datos.rol === 'comprador' && datos.cooperativaId !== undefined) {
    throw new ErrorUsuario('Una cuenta de comprador no se vincula con una cooperativa.');
  }

  try {
    const { rows } = await db.query<FilaUsuario>(
      `INSERT INTO usuarios (email, hash_clave, rol, cooperativa_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, rol, cooperativa_id`,
      [email, await calcularHashClave(datos.clave), datos.rol, datos.cooperativaId ?? null],
    );
    return aUsuario(rows[0]);
  } catch (error) {
    const codigo = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    if (codigo === '23505') throw new ErrorUsuario('Ya existe una cuenta con ese email.');
    if (codigo === '23503') throw new ErrorUsuario('La cooperativa indicada no existe.');
    throw error;
  }
}
