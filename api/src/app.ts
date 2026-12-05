import type { BaseConsultas } from './gestion/pedidos.gestion.js';
import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import { crearRouterGestion } from './gestion/gestion.routes.js';
import { crearRouterPedidos } from './pedidos/pedidos.routes.js';
import { crearRouterProductos } from './productos/productos.routes.js';
import type { BaseProductos } from './productos/productos.servicio.js';
import { crearRouterSesiones } from './sesiones/sesiones.routes.js';
import type { BaseSesiones } from './sesiones/sesiones.servicio.js';

const manejarError: ErrorRequestHandler = (_error, _req, res, _next) => {
  console.error('Error interno del servidor');
  res.status(500).json({ error: 'Error interno del servidor' });
};

export function crearApp(
  db: BaseProductos,
  dbPedidos?: Pick<Pool, 'connect'> & BaseConsultas,
  dbSesiones?: BaseSesiones,
) {
  const app = express();

  app.use(express.json());
  app.use(crearRouterProductos(db));

  if (dbSesiones) {
    if (dbPedidos) app.use(crearRouterPedidos(dbPedidos, dbSesiones));
    app.use(crearRouterSesiones(dbSesiones));
    app.use('/gestion', crearRouterGestion(db, dbSesiones, dbPedidos));
  }

  app.use(manejarError);
  return app;
}
