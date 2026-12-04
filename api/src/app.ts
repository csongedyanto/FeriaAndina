import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import { crearRouterPedidos } from './pedidos/pedidos.routes.js';
import { crearRouterProductos } from './productos/productos.routes.js';
import type { BaseProductos } from './productos/productos.servicio.js';

const manejarError: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor' });
};

export function crearApp(db: BaseProductos, dbPedidos?: Pick<Pool, 'connect'>) {
  const app = express();

  app.use(express.json());
  app.use(crearRouterProductos(db));

  if (dbPedidos) {
    app.use(crearRouterPedidos(dbPedidos));
  }

  app.use(manejarError);
  return app;
}
