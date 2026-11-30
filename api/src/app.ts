import express, { type ErrorRequestHandler } from 'express';
import { crearRouterProductos } from './productos/productos.routes.js';
import type { BaseProductos } from './productos/productos.servicio.js';

const manejarError: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor' });
};

export function crearApp(db: BaseProductos) {
  const app = express();
  app.use(crearRouterProductos(db));
  app.use(manejarError);
  return app;
}
