import { Router } from 'express';
import {
  listarProductos,
  PRODUCTOS_POR_PAGINA,
  type BaseProductos,
} from './productos.servicio.js';

const ID_MAXIMO = 2_147_483_647;

function enteroPositivo(valor: unknown): number {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    return NaN;
  }
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : NaN;
}

export function crearRouterProductos(db: BaseProductos): Router {
  const router = Router();

  router.get('/productos', async (req, res) => {
    const cooperativaId = enteroPositivo(req.query.cooperativaId);
    if (Number.isNaN(cooperativaId) || cooperativaId > ID_MAXIMO) {
      res.status(400).json({ error: 'cooperativaId inválido' });
      return;
    }

    const pagina = enteroPositivo(req.query.pagina ?? '1');
    const desplazamiento = (pagina - 1) * PRODUCTOS_POR_PAGINA;
    if (!Number.isSafeInteger(desplazamiento)) {
      res.status(400).json({ error: 'pagina inválida' });
      return;
    }

    res.json(await listarProductos(db, cooperativaId, desplazamiento));
  });

  return router;
}
