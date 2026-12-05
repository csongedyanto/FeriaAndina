import { Router, type RequestHandler, type Response } from 'express';
import {
  buscarSesion,
  cerrarSesion,
  extraerToken,
  iniciarSesion,
  LARGO_MAXIMO_CLAVE,
  type BaseSesiones,
  type Rol,
  type Usuario,
} from './sesiones.servicio.js';

export type SesionAutenticada = { token: string; usuario: Usuario };

function responderNoAutenticado(res: Response) {
  res.set('WWW-Authenticate', 'Bearer')
    .status(401)
    .json({ error: 'Sesión ausente, inválida o vencida' });
}

export function exigirSesion(db: BaseSesiones): RequestHandler {
  return async (req, res, next) => {
    const token = extraerToken(req.get('authorization'));
    const usuario = token ? await buscarSesion(db, token) : null;
    if (!token || !usuario) {
      responderNoAutenticado(res);
      return;
    }
    const sesion: SesionAutenticada = { token, usuario };
    res.locals.sesion = sesion;
    next();
  };
}

export function sesionActual(res: Response): SesionAutenticada {
  const sesion: SesionAutenticada | undefined = res.locals.sesion;
  if (!sesion) throw new Error('La ruta necesita exigirSesion');
  return sesion;
}

export function exigirRol(rol: Rol): RequestHandler {
  return (_req, res, next) => {
    if (sesionActual(res).usuario.rol !== rol) {
      const quienes = rol === 'cooperativa' ? 'las cooperativas' : 'los compradores';
      res.status(403).json({ error: `Solo ${quienes} pueden usar esta ruta` });
      return;
    }
    next();
  };
}

export function cooperativaDeSesion(res: Response): number {
  const { usuario } = sesionActual(res);
  if (usuario.rol !== 'cooperativa') throw new Error('La ruta necesita exigirRol(cooperativa)');
  return usuario.cooperativaId;
}

export function compradorDeSesion(res: Response): number {
  const { usuario } = sesionActual(res);
  if (usuario.rol !== 'comprador') throw new Error('La ruta necesita exigirRol(comprador)');
  return usuario.id;
}

function sonCredenciales(valor: unknown): valor is { email: string; clave: string } {
  return typeof valor === 'object' && valor !== null
    && 'email' in valor && typeof valor.email === 'string'
    && valor.email.trim().length <= 254 && /^[^\s@]+@[^\s@]+$/.test(valor.email.trim())
    && 'clave' in valor && typeof valor.clave === 'string'
    && valor.clave.length >= 1 && valor.clave.length <= LARGO_MAXIMO_CLAVE;
}

export function crearRouterSesiones(db: BaseSesiones): Router {
  const router = Router();

  router.post('/sesiones', async (req, res) => {
    if (!sonCredenciales(req.body)) {
      res.status(400).json({ error: 'Email o clave inválidos' });
      return;
    }

    const sesion = await iniciarSesion(db, req.body.email, req.body.clave);
    if (!sesion) {
      res.status(401).json({ error: 'Email o clave incorrectos' });
      return;
    }
    res.status(201).json(sesion);
  });

  router.get('/sesiones/actual', exigirSesion(db), (_req, res) => {
    res.json({ usuario: sesionActual(res).usuario });
  });

  router.delete('/sesiones/actual', exigirSesion(db), async (_req, res) => {
    await cerrarSesion(db, sesionActual(res).token);
    res.status(204).end();
  });

  return router;
}
