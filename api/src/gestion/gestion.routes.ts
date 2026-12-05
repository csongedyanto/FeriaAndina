import { Router } from 'express';
import {
  desplazamientoDePagina,
  enteroPositivo,
  ID_MAXIMO,
} from '../productos/productos.routes.js';
import {
  agregarStock,
  buscarProductoDeCooperativa,
  crearProducto,
  darDeBajaProducto,
  listarProductos,
  modificarProducto,
  type BaseProductos,
} from '../productos/productos.servicio.js';
import { leerCambiosProducto, leerProductoNuevo, leerUnidades } from './producto.validacion.js';
import {
  avanzarEstadoPedido,
  esEstadoDestino,
  esMes,
  listarPedidosDeCooperativa,
  ventasDelMes,
  type BaseConsultas,
} from './pedidos.gestion.js';
import { cooperativaDeSesion, exigirRol, exigirSesion } from '../sesiones/sesiones.routes.js';
import type { BaseSesiones } from '../sesiones/sesiones.servicio.js';

function leerId(valor: unknown): number | null {
  const id = enteroPositivo(valor);
  return Number.isNaN(id) || id > ID_MAXIMO ? null : id;
}

const NO_ENCONTRADO = { error: 'Producto no encontrado' };

export function crearRouterGestion(
  dbProductos: BaseProductos,
  dbSesiones: BaseSesiones,
  dbPedidos?: BaseConsultas,
): Router {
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
    const id = leerId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }

    const producto = await buscarProductoDeCooperativa(dbProductos, cooperativaDeSesion(res), id);
    if (!producto) {
      res.status(404).json(NO_ENCONTRADO);
      return;
    }
    res.json(producto);
  });

  router.post('/productos/:id/stock', async (req, res) => {
    const id = leerId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }
    const lectura = leerUnidades(req.body);
    if ('error' in lectura) {
      res.status(400).json({ error: lectura.error });
      return;
    }

    const producto = await agregarStock(dbProductos, cooperativaDeSesion(res), id, lectura.unidades);
    if (producto === null) {
      res.status(404).json(NO_ENCONTRADO);
      return;
    }
    if (producto === 'excede') {
      res.status(400).json({ error: 'El stock resultante supera el máximo de 2147483647' });
      return;
    }
    res.json(producto);
  });

  router.patch('/productos/:id', async (req, res) => {
    const id = leerId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }
    const lectura = leerCambiosProducto(req.body);
    if ('error' in lectura) {
      res.status(400).json({ error: lectura.error });
      return;
    }

    const producto = await modificarProducto(dbProductos, cooperativaDeSesion(res), id, lectura.cambios);
    if (!producto) {
      res.status(404).json(NO_ENCONTRADO);
      return;
    }
    res.json(producto);
  });

  router.delete('/productos/:id', async (req, res) => {
    const id = leerId(req.params.id);
    if (id === null) {
      res.status(400).json({ error: 'id inválido' });
      return;
    }

    if (!(await darDeBajaProducto(dbProductos, cooperativaDeSesion(res), id))) {
      res.status(404).json(NO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  if (dbPedidos) {
    router.get('/pedidos', async (req, res) => {
      const desplazamiento = desplazamientoDePagina(req.query.pagina);
      if (Number.isNaN(desplazamiento)) {
        res.status(400).json({ error: 'pagina inválida' });
        return;
      }

      res.json(await listarPedidosDeCooperativa(dbPedidos, cooperativaDeSesion(res), desplazamiento));
    });

    router.patch('/pedidos/:id', async (req, res) => {
      const id = leerId(req.params.id);
      if (id === null) {
        res.status(400).json({ error: 'id inválido' });
        return;
      }
      const estado: unknown = req.body?.estado;
      if (!esEstadoDestino(estado)) {
        res.status(400).json({ error: 'El estado debe ser preparado o entregado' });
        return;
      }

      const resultado = await avanzarEstadoPedido(dbPedidos, cooperativaDeSesion(res), id, estado);
      if ('error' in resultado) {
        if (resultado.error === 'no-encontrado') {
          res.status(404).json({ error: 'Pedido no encontrado' });
          return;
        }
        res.status(409).json({ error: `El pedido está ${resultado.actual} y no puede pasar a ${estado}` });
        return;
      }
      res.json(resultado);
    });

    router.get('/ventas', async (req, res) => {
      if (!esMes(req.query.mes)) {
        res.status(400).json({ error: 'El mes debe tener el formato AAAA-MM' });
        return;
      }
      res.json(await ventasDelMes(dbPedidos, cooperativaDeSesion(res), req.query.mes));
    });
  }

  return router;
}
