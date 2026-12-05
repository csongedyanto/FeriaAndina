import { Router } from 'express';
import {
  desplazamientoDePagina,
  enteroPositivo,
  ID_MAXIMO,
} from '../productos/productos.routes.js';
import {
  buscarProductoDeCooperativa,
  crearProducto,
  listarProductos,
  type BaseProductos,
} from '../productos/productos.servicio.js';
import { leerProductoNuevo } from './producto.validacion.js';
import { cooperativaDeSesion, exigirRol, exigirSesion } from '../sesiones/sesiones.routes.js';
import type { BaseSesiones } from '../sesiones/sesiones.servicio.js';

export function crearRouterGestion(dbProductos: BaseProductos, dbSesiones: BaseSesiones): Router {
  const router = Router();

  router.use(exigirSesion(dbSesiones), exigirRol('cooperativa'));

  router.get('/productos', async (req, res) => {
    const desplazamiento = desplazamientoDePagina(req.query.pagina);
    if (Number.isNaN(desplazamiento)) {
      res.status(400).json({ error: 'pagina inválida' });
      return;
    }

    res.json(await listarProductos(dbProductos, cooperativaDeSesion(res), desplazamiento));
  });

  router.post('/productos', async (req, res) => {
    const lectura = leerProductoNuevo(req.body);
    if ('error' in lectura) {
      res.status(400).json({ error: lectura.error });
      return;
    }

    const producto = await crearProducto(dbProductos, cooperativaDeSesion(res), lectura.producto);
    res.status(201).location(`/gestion/productos/${producto.id}`).json(producto);
  });

  router.get('/productos/:id', async (req, res) => {
    const id = enteroPositivo(req.params.id);
    if (Number.isNaN(id) || id > ID_MAXIMO) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }

    const producto = await buscarProductoDeCooperativa(dbProductos, cooperativaDeSesion(res), id);
    if (!producto) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    res.json(producto);
  });

  return router;
}
